"""
agent/main.py

Alvey classroom AI agent.

HTTP server (Cloud Run requirement):
  GET  /health  → 200 OK (health check, always works)
  POST /start   → lazily imports pipecat, runs the agent, blocks until session ends

All heavy imports (pipecat, google, firestore) are deferred until /start
is called so the server boots instantly even if deps have issues.
"""

import json
import os
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from loguru import logger

# Load .env if present (no error if missing on Cloud Run)
try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass


# ---------------------------------------------------------------------------
# Session runner — imports are lazy so /health works without pipecat installed
# ---------------------------------------------------------------------------

async def run_session(room_url: str, bot_token: str, session_id: str):
    import asyncio
    import time

    project_id     = os.environ["FIREBASE_PROJECT_ID"]
    webhook_url    = os.environ["WEBHOOK_URL"]
    webhook_secret = os.environ["WEBHOOK_SECRET"]

    # Lazy imports — only loaded when a session starts
    from transport_factory import create_transport
    from ai_brain import AlveyAiBrain
    from firestore_bridge import FirestoreBridge
    from session_end_handler import post_session_end

    session_start = time.time()
    participant_uids: list[str] = []
    transcription_capture_ids: set[str] = set()

    transport = create_transport(room_url=room_url, token=bot_token)
    brain = AlveyAiBrain(session_id=session_id)

    fb_bridge = FirestoreBridge(project_id=project_id, session_id=session_id)
    await fb_bridge.start()
    brain.on_transcript_update(fb_bridge.enqueue_transcript_entry)
    try:
        tutor_uid, student_uid = await fb_bridge.get_session_participant_uids()
    except Exception as e:
        tutor_uid, student_uid = None, None
        logger.warning(f"Could not load session participant identities: {e}")

    _, task = brain.build_pipeline(transport)

    @transport.event_handler("on_participant_joined")
    async def on_joined(transport_ref, participant):
        uid = participant.get("info", {}).get("userId", "")
        daily_sid = participant.get("id", "")
        if daily_sid and daily_sid not in transcription_capture_ids:
            # Claim synchronously before awaiting so overlapping join callbacks
            # cannot request capture twice for the same Daily participant ID.
            transcription_capture_ids.add(daily_sid)
            try:
                await transport.capture_participant_transcription(daily_sid)
            except Exception as e:
                logger.error(f"Could not enable transcription for participant {daily_sid}: {e}")
        if uid:
            if uid not in participant_uids:
                participant_uids.append(uid)
        if daily_sid:
            role = "participant"
            if uid and uid == tutor_uid and uid != student_uid:
                role = "tutor"
            elif uid and uid == student_uid and uid != tutor_uid:
                role = "student"
            brain.register_participant(daily_sid, uid, role)

    @transport.event_handler("on_participant_left")
    async def on_left(transport_ref, participant, reason):
        logger.info(f"Left: {participant.get('id', '?')} {reason}")

    logger.info(f"Bot joining: {room_url}")
    from pipecat.pipeline.runner import PipelineRunner
    pipeline_error = None
    try:
        await PipelineRunner(handle_sigint=False).run(task)
    except BaseException as e:
        pipeline_error = e
        if isinstance(e, asyncio.CancelledError):
            logger.warning(f"Session {session_id} cancelled; flushing accepted transcript entries.")
        else:
            logger.exception(f"PipelineRunner failed for session {session_id}: {e}")

    duration = time.time() - session_start
    logger.info(f"Session ended: {duration:.0f}s, {len(brain.transcript)} turns")

    flush_error = None
    try:
        await fb_bridge.flush_transcript()
    except BaseException as e:
        flush_error = e
        if isinstance(e, asyncio.CancelledError):
            logger.error(f"Transcript flush was cancelled for session {session_id}.")
        else:
            logger.exception(
                f"Transcript flush failed for session {session_id}; "
                "skipping session-end webhook so incomplete Firestore data is not "
                f"reported as complete: {e}"
            )

    post_error = None
    try:
        if pipeline_error is None and flush_error is None:
            await post_session_end(
                webhook_url=webhook_url, webhook_secret=webhook_secret,
                session_id=session_id, transcript=brain.get_transcript(),
                duration_seconds=duration, participant_uids=participant_uids,
            )
        elif pipeline_error is not None and flush_error is None:
            logger.warning(
                f"Skipping session-end webhook for failed/cancelled pipeline "
                f"session {session_id}."
            )
    except BaseException as e:
        post_error = e
        if isinstance(e, asyncio.CancelledError):
            logger.warning(f"Session-end webhook was cancelled for {session_id}.")
        else:
            logger.exception(f"Session-end webhook failed for {session_id}: {e}")

    cleanup_errors = []
    try:
        await fb_bridge.stop()
    except BaseException as e:
        cleanup_errors.append(e)
        logger.exception(f"Firestore bridge cleanup failed for {session_id}: {e}")
    if pipeline_error is not None:
        raise pipeline_error
    if flush_error is not None:
        raise flush_error
    if post_error is not None:
        raise post_error
    if cleanup_errors:
        raise RuntimeError(
            f"Session cleanup had {len(cleanup_errors)} error(s) for {session_id}."
        ) from cleanup_errors[0]


# ---------------------------------------------------------------------------
# HTTP server
# ---------------------------------------------------------------------------

class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_GET(self):
        if self.path == "/health":
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.end_headers()
            self.wfile.write(b"ok")
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        if self.path != "/start":
            self.send_response(404)
            self.end_headers()
            return

        try:
            length = int(self.headers.get("Content-Length", 0))
            body = json.loads(self.rfile.read(length)) if length else {}
        except Exception:
            self.send_response(400)
            self.end_headers()
            return

        room_url  = body.get("roomUrl", "")
        token     = body.get("token", "")
        session_id = body.get("sessionId", "")

        if not all([room_url, token, session_id]):
            self.send_response(400)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(b'{"error":"roomUrl, token, sessionId required"}')
            return

        logger.info(f"START session {session_id}")

        # Start the session in a background thread so we can return 200
        # immediately. The thread keeps the container alive.
        import threading
        import asyncio

        def run_bg():
            try:
                asyncio.run(run_session(room_url, token, session_id))
            except Exception as e:
                logger.error(f"Background session failed: {e}")

        t = threading.Thread(target=run_bg, daemon=False)
        t.start()

        # Give the bot 3 seconds to start joining, then return 200
        import time
        time.sleep(3)

        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(b'{"ok":true}')


def main():
    port = int(os.environ.get("PORT", 8080))
    server = ThreadingHTTPServer(("0.0.0.0", port), Handler)
    logger.info(f"Listening on :{port}")
    server.serve_forever()


if __name__ == "__main__":
    main()
