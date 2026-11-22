"""
agent/ai_brain.py

Daily transcription collection and participant attribution.
"""

import time
from dataclasses import dataclass, field
from typing import Callable, Optional

from loguru import logger
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.task import PipelineTask, PipelineParams
from pipecat.frames.frames import TranscriptionFrame, Frame
from pipecat.processors.frame_processor import FrameDirection, FrameProcessor


@dataclass
class TranscriptEntry:
    speaker: str
    text: str
    timestamp: float = field(default_factory=time.time)
    participant_id: Optional[str] = None

    def to_dict(self) -> dict:
        return {
            "speaker": self.speaker,
            "text": self.text,
            "timestamp": self.timestamp,
            "participantId": self.participant_id,
        }


class TranscriptCollector(FrameProcessor):
    """Record finalized Daily transcription frames and pass them downstream."""

    def __init__(self, record_callback: Callable[[str, Optional[str]], None]):
        super().__init__()
        self._record_callback = record_callback

    async def process_frame(self, frame: Frame, direction: FrameDirection):
        await super().process_frame(frame, direction)
        if isinstance(frame, TranscriptionFrame) and frame.text.strip():
            self._record_callback(frame.text, frame.user_id or None)
        await self.push_frame(frame, direction)


class AlveyAiBrain:
    """Collect Daily transcription frames and attribute them to participants."""

    def __init__(self, session_id: str):
        self.session_id = session_id
        self.transcript: list[TranscriptEntry] = []
        self._on_transcript_cb: Optional[Callable[[TranscriptEntry], None]] = None
        self._task: Optional[PipelineTask] = None
        self._participant_uid_map: dict[str, str] = {}
        self._participant_role_map: dict[str, str] = {}

    def register_participant(self, daily_sid: str, uid: str, role: str):
        if uid:
            self._participant_uid_map[daily_sid] = uid
        self._participant_role_map[daily_sid] = (
            role if role in ("tutor", "student") else "participant"
        )
        logger.debug(f"Registered participant: {daily_sid} → {uid} ({role})")

    def on_transcript_update(self, callback: Callable[[TranscriptEntry], None]):
        self._on_transcript_cb = callback

    def _record(self, speaker: str, text: str, participant_id: Optional[str] = None):
        entry = TranscriptEntry(
            speaker=speaker,
            text=text,
            participant_id=participant_id,
        )
        self.transcript.append(entry)
        logger.debug(f"[{speaker}] {text[:80]}")
        if self._on_transcript_cb:
            self._on_transcript_cb(entry)

    def _record_transcription(self, text: str, participant_id: Optional[str]):
        speaker = self._participant_role_map.get(
            participant_id or "", "participant"
        )
        self._record(speaker, text, participant_id)

    def build_pipeline(self, transport) -> tuple[Pipeline, PipelineTask]:
        pipeline = Pipeline([
            transport.input(),
            TranscriptCollector(self._record_transcription),
            transport.output(),
        ])

        self._task = PipelineTask(
            pipeline,
            params=PipelineParams(allow_interruptions=True),
        )
        return pipeline, self._task

    def get_transcript(self) -> list[dict]:
        return [entry.to_dict() for entry in self.transcript]
