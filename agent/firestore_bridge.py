"""
agent/firestore_bridge.py

Persists Daily transcription entries incrementally under the session
document using a bounded asynchronous writer with retry and shutdown handling.
"""

import asyncio
import math
import os
import random
import uuid
from dataclasses import dataclass

from google.api_core.exceptions import (
    Aborted,
    BadGateway,
    DeadlineExceeded,
    GatewayTimeout,
    InternalServerError,
    ResourceExhausted,
    RetryError,
    ServiceUnavailable,
    TooManyRequests,
)
from loguru import logger
from google.cloud import firestore
from google.cloud.firestore_v1.async_transaction import async_transactional


@dataclass
class _TranscriptWrite:
    write_id: str
    entry: dict


class FirestoreBridge:
    TRANSCRIPT_QUEUE_SIZE = 256
    TRANSCRIPT_WRITE_ATTEMPTS = 5
    DEFAULT_TRANSCRIPT_FLUSH_TIMEOUT_SECONDS = 30.0
    DEFAULT_TRANSCRIPT_SHUTDOWN_TIMEOUT_SECONDS = 10.0
    MAX_TRANSCRIPT_TIMEOUT_SECONDS = 300.0
    TRANSIENT_WRITE_ERRORS = (
        Aborted,
        BadGateway,
        DeadlineExceeded,
        GatewayTimeout,
        InternalServerError,
        ResourceExhausted,
        RetryError,
        ServiceUnavailable,
        TooManyRequests,
        asyncio.TimeoutError,
        ConnectionError,
    )

    def __init__(
        self,
        project_id: str,
        session_id: str,
        *,
        transcript_flush_timeout_seconds: float | None = None,
        transcript_shutdown_timeout_seconds: float | None = None,
    ):
        self.project_id = project_id
        self.session_id = session_id
        self._db: firestore.AsyncClient | None = None
        self._transcript_queue: asyncio.Queue[_TranscriptWrite | None] = asyncio.Queue(
            maxsize=self.TRANSCRIPT_QUEUE_SIZE,
        )
        self._transcript_writer: asyncio.Task | None = None
        self._transcript_enqueue_error: Exception | None = None
        self._transcript_write_error: Exception | None = None
        self._transcript_flush_timeout = self._get_timeout(
            transcript_flush_timeout_seconds,
            "ALVEY_TRANSCRIPT_FLUSH_TIMEOUT_SECONDS",
            self.DEFAULT_TRANSCRIPT_FLUSH_TIMEOUT_SECONDS,
        )
        self._transcript_shutdown_timeout = self._get_timeout(
            transcript_shutdown_timeout_seconds,
            "ALVEY_TRANSCRIPT_SHUTDOWN_TIMEOUT_SECONDS",
            self.DEFAULT_TRANSCRIPT_SHUTDOWN_TIMEOUT_SECONDS,
        )

    @staticmethod
    def _get_timeout(value: float | None, env_name: str, default: float) -> float:
        if value is None:
            raw_value = os.getenv(env_name)
            value = float(raw_value) if raw_value is not None else default
        if not math.isfinite(value) or value <= 0:
            raise ValueError(f"{env_name} must be a finite value greater than zero.")
        if value > FirestoreBridge.MAX_TRANSCRIPT_TIMEOUT_SECONDS:
            raise ValueError(
                f"{env_name} must not exceed "
                f"{FirestoreBridge.MAX_TRANSCRIPT_TIMEOUT_SECONDS:.0f} seconds."
            )
        return value

    async def start(self):
        """Start the asynchronous transcript writer."""
        self._db = firestore.AsyncClient(project=self.project_id)
        self._transcript_writer = asyncio.create_task(
            self._write_transcripts(),
            name=f"transcript-writer-{self.session_id}",
        )
        logger.info(f"FirestoreBridge transcript writer started for {self.session_id}.")

    def enqueue_transcript_entry(self, entry: dict):
        """Queue an entry without doing Firestore I/O in the Pipecat callback."""
        try:
            if not self._transcript_writer or self._transcript_writer.done():
                raise RuntimeError("Transcript writer is not running; entry was not persisted.")

            # Accept either the brain's TranscriptEntry or its serialized form.
            # Keep serialization, copying, UUID allocation, and queue insertion
            # inside this guard so callback errors cannot escape into Pipecat.
            serialized_entry = dict(
                entry.to_dict() if hasattr(entry, "to_dict") else entry
            )
            item = _TranscriptWrite(write_id=uuid.uuid4().hex, entry=serialized_entry)
            self._transcript_queue.put_nowait(item)
        except asyncio.QueueFull:
            error = RuntimeError(
                f"Transcript write queue is full for session {self.session_id}; "
                "the entry remains in agent memory but was not queued for Firestore."
            )
            self._transcript_enqueue_error = self._transcript_enqueue_error or error
            logger.error(str(error))
        except Exception as exc:
            self._transcript_enqueue_error = self._transcript_enqueue_error or exc
            logger.exception(
                f"Could not enqueue transcript entry for session {self.session_id}; "
                f"persistence is incomplete: {exc}"
            )

    async def _write_transcripts(self):
        try:
            while True:
                item = await self._transcript_queue.get()
                try:
                    if item is None:
                        return
                    await self._write_transcript_with_retry(item)
                except Exception as exc:
                    self._transcript_write_error = self._transcript_write_error or exc
                    logger.exception(
                        f"Transcript persistence failed for session {self.session_id} "
                        f"(write {item.write_id if item else 'shutdown'}): {exc}"
                    )
                finally:
                    self._transcript_queue.task_done()
        except asyncio.CancelledError:
            error = RuntimeError(
                f"Transcript writer was cancelled for session {self.session_id}; "
                "queued persistence may be incomplete."
            )
            self._transcript_write_error = self._transcript_write_error or error
            raise
        except BaseException as exc:
            error = RuntimeError(
                f"Transcript writer exited unexpectedly for session {self.session_id}."
            )
            self._transcript_write_error = self._transcript_write_error or error
            logger.exception(f"{error} Cause: {exc}")
            raise

    async def _write_transcript_with_retry(self, item: _TranscriptWrite):
        for attempt in range(1, self.TRANSCRIPT_WRITE_ATTEMPTS + 1):
            try:
                await self._write_transcript_transaction(item)
                return
            except Exception as exc:
                if not self._is_transient_write_error(exc):
                    raise
                if attempt == self.TRANSCRIPT_WRITE_ATTEMPTS:
                    raise
                delay = min(0.5 * (2 ** (attempt - 1)), 8) + random.uniform(0, 0.25)
                logger.warning(
                    f"Transient Firestore transcript write failure for session "
                    f"{self.session_id}, attempt {attempt}/"
                    f"{self.TRANSCRIPT_WRITE_ATTEMPTS}; retrying in {delay:.2f}s: {exc}"
                )
                await asyncio.sleep(delay)

    @classmethod
    def _is_transient_write_error(cls, error: Exception) -> bool:
        """Recognize retryable SDK errors, including wrapped Aborted errors."""
        current: BaseException | None = error
        seen: set[int] = set()
        while current is not None and id(current) not in seen:
            if isinstance(current, cls.TRANSIENT_WRITE_ERRORS):
                return True
            seen.add(id(current))
            current = current.__cause__ or current.__context__
        return False

    async def _write_transcript_transaction(self, item: _TranscriptWrite):
        session_ref = self._db.collection("sessions").document(self.session_id)
        receipt_ref = (
            session_ref.collection("transcript_write_receipts").document(item.write_id)
        )
        transcript_ref = session_ref.collection("transcript")

        @async_transactional
        async def write_entry(transaction):
            receipt = await receipt_ref.get(transaction=transaction)
            if receipt.exists:
                return receipt.to_dict()["sequence"]

            session = await session_ref.get(transaction=transaction)
            session_data = session.to_dict() or {}
            sequence = int(session_data.get("transcriptSequence", 0)) + 1
            entry_id = f"{sequence:020d}"

            transaction.set(
                session_ref,
                {"transcriptSequence": sequence},
                merge=True,
            )
            transaction.set(
                transcript_ref.document(entry_id),
                {**item.entry, "sequence": sequence},
            )
            transaction.set(receipt_ref, {"sequence": sequence})
            return sequence

        transaction = self._db.transaction()
        sequence = await write_entry(transaction)
        logger.debug(
            f"Persisted transcript entry {sequence} for session {self.session_id}."
        )

    async def flush_transcript(self):
        """Wait for all accepted transcript entries and fail if any were lost."""
        if self._transcript_writer is None:
            raise RuntimeError(f"Transcript writer was never started for session {self.session_id}.")
        if self._transcript_writer.done() and self._transcript_queue.qsize():
            raise RuntimeError(
                f"Transcript writer stopped with queued entries for session {self.session_id}."
            )
        try:
            await asyncio.wait_for(
                self._transcript_queue.join(),
                timeout=self._transcript_flush_timeout,
            )
        except asyncio.TimeoutError as exc:
            error = TimeoutError(
                f"Transcript flush timed out after {self._transcript_flush_timeout:.1f}s "
                f"for session {self.session_id}."
            )
            self._transcript_write_error = self._transcript_write_error or error
            logger.error(str(error))
            raise error from exc
        errors = [
            error for error in (
                self._transcript_enqueue_error,
                self._transcript_write_error,
            )
            if error is not None
        ]
        if errors:
            raise RuntimeError(
                f"Transcript flush incomplete for session {self.session_id}; "
                f"{len(errors)} persistence error(s) occurred."
            ) from errors[0]
        logger.info(f"Transcript queue flushed for session {self.session_id}.")

    async def get_session_participant_uids(self) -> tuple[str | None, str | None]:
        """Read the canonical tutor and student UIDs from the session document."""
        if not self._db:
            raise RuntimeError("FirestoreBridge must be started before reading session data.")

        session_ref = self._db.collection("sessions").document(self.session_id)
        session_snapshot = await session_ref.get()
        if not session_snapshot.exists:
            return None, None

        data = session_snapshot.to_dict() or {}
        tutor_uid = data.get("tutorId")
        student_uid = data.get("studentId")
        return (
            tutor_uid if isinstance(tutor_uid, str) and tutor_uid else None,
            student_uid if isinstance(student_uid, str) and student_uid else None,
        )

    async def stop(self):
        """Drain and stop the transcript writer within bounded timeouts."""
        stop_errors = []
        writer = self._transcript_writer
        if writer and not writer.done():
            drained = False
            try:
                await asyncio.wait_for(
                    self._transcript_queue.join(),
                    timeout=self._transcript_shutdown_timeout,
                )
                drained = True
            except asyncio.TimeoutError as exc:
                stop_errors.append(exc)
                logger.error(
                    f"Transcript queue did not drain within "
                    f"{self._transcript_shutdown_timeout:.1f}s for session {self.session_id}; "
                    "cancelling the writer."
                )

            if drained:
                try:
                    self._transcript_queue.put_nowait(None)
                except asyncio.QueueFull as exc:
                    stop_errors.append(exc)
                    logger.error(f"Could not enqueue writer shutdown marker for {self.session_id}.")
            if not drained:
                writer.cancel()

            done, _ = await asyncio.wait(
                {writer}, timeout=self._transcript_shutdown_timeout,
            )
            if not done:
                error = TimeoutError(
                    f"Transcript writer did not stop within "
                    f"{self._transcript_shutdown_timeout:.1f}s for session {self.session_id}."
                )
                stop_errors.append(error)
                writer.cancel()
                logger.error(str(error))
                writer.add_done_callback(self._discard_pending_after_writer_exit)
            else:
                try:
                    await writer
                except BaseException as exc:
                    stop_errors.append(exc)
                    logger.error(
                        f"Transcript writer exited with an error for {self.session_id}: {exc}"
                    )
                if not drained:
                    self._discard_pending_after_writer_exit(writer)

        if self._db:
            try:
                self._db.close()
            except Exception as exc:
                stop_errors.append(exc)
                logger.exception(f"Failed to close Firestore client for {self.session_id}: {exc}")

        if stop_errors:
            raise RuntimeError(
                f"FirestoreBridge shutdown had {len(stop_errors)} error(s) for session "
                f"{self.session_id}."
            ) from stop_errors[0]

    def _discard_pending_after_writer_exit(self, writer):
        """Account for entries abandoned after a bounded writer shutdown timeout."""
        try:
            writer.result()
        except BaseException:
            # The writer's cancellation/failure is reported through the latched
            # write error. This callback only prevents an unobserved task error.
            pass
        discarded = 0
        while True:
            try:
                self._transcript_queue.get_nowait()
            except asyncio.QueueEmpty:
                break
            else:
                self._transcript_queue.task_done()
                discarded += 1
        if discarded:
            error = RuntimeError(
                f"Discarded {discarded} queued transcript write(s) after writer shutdown "
                f"for session {self.session_id}."
            )
            self._transcript_write_error = self._transcript_write_error or error
            logger.error(str(error))
