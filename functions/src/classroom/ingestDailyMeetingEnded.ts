import { createHash, createHmac, timingSafeEqual } from "crypto";
import * as admin from "firebase-admin";
import * as logger from "firebase-functions/logger";
import { defineSecret } from "firebase-functions/params";
import { onDocumentCreated } from "firebase-functions/v2/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { finalizePostClassNotes } from "./postClassNotes.js";

const DAILY_WEBHOOK_SECRET = defineSecret("DAILY_WEBHOOK_SECRET");
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");
const SIGNATURE_TOLERANCE_MS = 5 * 60 * 1000;

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

interface ParsedMeetingEnded {
  eventId: string;
  room: string;
  meetingId: string;
  startTs: number;
  endTs: number;
  fingerprint: string;
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

/** Daily signs `${timestamp}.${JSON.stringify(event)}` using its base64 hmac secret. */
export function verifyDailyWebhookSignature(
  event: unknown,
  timestamp: string | undefined,
  signature: string | undefined,
  base64Secret: string,
  nowMs = Date.now(),
): boolean {
  if (
    !timestamp || !/^\d{10}(?:\d{3})?$/.test(timestamp) ||
    !signature || !/^[A-Za-z0-9+/]+={0,2}$/.test(signature) ||
    !base64Secret || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64Secret)
  ) {
    return false;
  }

  const timestampValue = Number(timestamp);
  if (!Number.isSafeInteger(timestampValue)) return false;
  const timestampMs = timestamp.length === 13 ? timestampValue : timestampValue * 1000;
  if (Math.abs(nowMs - timestampMs) > SIGNATURE_TOLERANCE_MS) return false;

  let eventJson: string;
  try {
    eventJson = JSON.stringify(event);
  } catch {
    return false;
  }
  if (typeof eventJson !== "string") return false;

  const key = Buffer.from(base64Secret, "base64");
  const received = Buffer.from(signature, "base64");
  // Reject non-canonical base64 instead of relying on Buffer's lenient decoder.
  if (!key.length || key.toString("base64") !== base64Secret) return false;
  if (!received.length || received.toString("base64") !== signature) return false;

  const expected = createHmac("sha256", key)
    .update(`${timestamp}.${eventJson}`, "utf8")
    .digest();
  return expected.length === received.length && timingSafeEqual(expected, received);
}

/** Return the event fields only for a structurally valid meeting.ended event. */
export function parseDailyMeetingEndedEvent(event: unknown): ParsedMeetingEnded | undefined {
  const envelope = asRecord(event);
  const payload = asRecord(envelope?.payload);
  if (
    !envelope || envelope.type !== "meeting.ended" ||
    typeof envelope.version !== "string" || !envelope.version ||
    typeof envelope.id !== "string" || !envelope.id.trim() ||
    typeof envelope.event_ts !== "number" || !Number.isFinite(envelope.event_ts) ||
    !payload ||
    typeof payload.room !== "string" || !payload.room.trim() ||
    typeof payload.meeting_id !== "string" || !payload.meeting_id.trim() ||
    typeof payload.start_ts !== "number" || !Number.isFinite(payload.start_ts) ||
    typeof payload.end_ts !== "number" || !Number.isFinite(payload.end_ts) ||
    payload.start_ts <= 0 || payload.end_ts < payload.start_ts
  ) {
    return undefined;
  }

  const normalized = {
    version: envelope.version,
    type: envelope.type,
    id: envelope.id,
    event_ts: envelope.event_ts,
    payload: {
      room: payload.room,
      meeting_id: payload.meeting_id,
      start_ts: payload.start_ts,
      end_ts: payload.end_ts,
    },
  };
  return {
    eventId: envelope.id,
    room: payload.room,
    meetingId: payload.meeting_id,
    startTs: payload.start_ts,
    endTs: payload.end_ts,
    fingerprint: createHash("sha256").update(JSON.stringify(normalized)).digest("hex"),
  };
}

type RoomMatch = "unknown" | "ambiguous" | { sessionId: string };

export function resolveRoomMatch(sessionIds: string[]): RoomMatch {
  if (sessionIds.length === 0) return "unknown";
  if (sessionIds.length !== 1) return "ambiguous";
  return { sessionId: sessionIds[0] };
}

export function compareEventReceipt(
  storedFingerprint: unknown,
  incomingFingerprint: string,
): "duplicate" | "collision" {
  return storedFingerprint === incomingFingerprint ? "duplicate" : "collision";
}

export function matchesStoredMeeting(
  stored: Record<string, unknown>,
  meeting: Pick<ParsedMeetingEnded, "meetingId" | "startTs" | "endTs" | "room">,
): boolean {
  const storedMeetingId = stored.dailyMeetingId;
  const storedRoom = stored.dailyMeetingRoom;
  const storedStartTs = stored.dailyMeetingStartTs;
  const storedEndTs = stored.dailyMeetingEndTs;
  return !(typeof storedMeetingId === "string" && storedMeetingId !== meeting.meetingId) &&
    !(typeof storedRoom === "string" && storedRoom !== meeting.room) &&
    !(typeof storedStartTs === "number" && storedStartTs !== meeting.startTs) &&
    !(typeof storedEndTs === "number" && storedEndTs !== meeting.endTs);
}

function eventDocumentId(eventId: string): string {
  return createHash("sha256").update(eventId).digest("hex");
}

async function persistDailyMeetingEnd(
  meeting: ParsedMeetingEnded,
): Promise<"stored" | "duplicate" | "unknown-room" | "ambiguous-room" | "identity-mismatch" | "event-id-collision"> {
  const eventRef = db.collection("daily_meeting_ended_events").doc(eventDocumentId(meeting.eventId));
  const roomQuery = db.collection("sessions")
    .where("providerRoomName", "==", meeting.room)
    .limit(2);

  return db.runTransaction(async (transaction) => {
    const previousEvent = await transaction.get(eventRef);
    if (previousEvent.exists) {
      return compareEventReceipt(previousEvent.get("fingerprint"), meeting.fingerprint) === "duplicate"
        ? "duplicate"
        : "event-id-collision";
    }

    const matchingSessions = await transaction.get(roomQuery);
    const roomMatch = resolveRoomMatch(matchingSessions.docs.map((doc) => doc.id));
    if (roomMatch === "unknown") return "unknown-room";
    if (roomMatch === "ambiguous") return "ambiguous-room";

    const sessionRef = db.collection("sessions").doc(roomMatch.sessionId);
    const sessionSnapshot = await transaction.get(sessionRef);
    if (!sessionSnapshot.exists) return "unknown-room";
    const session = sessionSnapshot.data() ?? {};
    if (
      session.providerRoomName !== meeting.room ||
      !matchesStoredMeeting(session, meeting)
    ) {
      return "identity-mismatch";
    }

    const meetingEndedAt = admin.firestore.Timestamp.fromMillis(meeting.endTs * 1000);
    transaction.set(sessionRef, {
      status: "ended",
      endedAt: meetingEndedAt,
      dailyMeetingId: meeting.meetingId,
      dailyMeetingRoom: meeting.room,
      dailyMeetingStartTs: meeting.startTs,
      dailyMeetingEndTs: meeting.endTs,
      dailyMeetingStartedAt: admin.firestore.Timestamp.fromMillis(meeting.startTs * 1000),
      dailyMeetingEndedAt: meetingEndedAt,
      dailyMeetingEndedEventId: meeting.eventId,
      dailyMeetingEndReceivedAt: admin.firestore.FieldValue.serverTimestamp(),
    }, { merge: true });
    transaction.create(eventRef, {
      eventId: meeting.eventId,
      fingerprint: meeting.fingerprint,
      sessionId: roomMatch.sessionId,
      room: meeting.room,
      meetingId: meeting.meetingId,
      startTs: meeting.startTs,
      endTs: meeting.endTs,
      receivedAt: admin.firestore.FieldValue.serverTimestamp(),
      status: "received",
    });
    return "stored";
  });
}

export const ingestDailyMeetingEnded = onRequest(
  {
    secrets: [DAILY_WEBHOOK_SECRET],
    cors: false,
    timeoutSeconds: 30,
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const timestamp = req.get("X-Webhook-Timestamp");
    const signature = req.get("X-Webhook-Signature");
    if (!verifyDailyWebhookSignature(
      req.body,
      timestamp,
      signature,
      DAILY_WEBHOOK_SECRET.value(),
    )) {
      logger.warn("Rejected Daily webhook with invalid signature or stale timestamp.");
      res.status(401).json({ error: "Invalid webhook signature" });
      return;
    }

    // Daily sends this signed probe when a domain webhook is configured or reactivated.
    if (asRecord(req.body)?.test === "test") {
      res.status(200).json({ ok: true, test: true });
      return;
    }

    const event = asRecord(req.body);
    if (!event || typeof event.type !== "string") {
      res.status(400).json({ error: "Invalid Daily event" });
      return;
    }
    if (event.type !== "meeting.ended") {
      // Other valid domain webhook events are acknowledged and ignored.
      res.status(200).json({ ok: true, ignored: true });
      return;
    }

    const meeting = parseDailyMeetingEndedEvent(req.body);
    if (!meeting) {
      res.status(400).json({ error: "Invalid meeting.ended payload" });
      return;
    }

    let outcome: Awaited<ReturnType<typeof persistDailyMeetingEnd>>;
    try {
      outcome = await persistDailyMeetingEnd(meeting);
    } catch (err) {
      logger.error("Could not persist Daily meeting-ended event; requesting delivery retry.", err);
      res.status(500).json({ error: "Could not persist meeting end" });
      return;
    }

    if (outcome === "unknown-room") {
      res.status(404).json({ error: "Unknown Daily room" });
      return;
    }
    if (outcome === "ambiguous-room") {
      res.status(409).json({ error: "Daily room maps to multiple sessions" });
      return;
    }
    if (outcome === "identity-mismatch" || outcome === "event-id-collision") {
      logger.error(`Rejected Daily event ${meeting.eventId}: ${outcome}.`);
      res.status(409).json({ error: "Daily meeting identity mismatch" });
      return;
    }

    // The end signal and idempotency receipt are durable before Daily receives 200.
    // A Firestore create trigger performs summary work asynchronously.
    res.status(200).json({
      ok: true,
      duplicate: outcome === "duplicate",
    });
  },
);

export const finalizeDailyMeetingEnded = onDocumentCreated(
  {
    document: "daily_meeting_ended_events/{eventHash}",
    retry: true,
    secrets: [GEMINI_API_KEY],
    timeoutSeconds: 120,
  },
  async (event) => {
    const data = event.data?.data();
    const sessionId = data?.sessionId;
    if (typeof sessionId !== "string" || !sessionId) {
      logger.error(`Daily meeting-ended event ${event.params.eventHash} has no sessionId.`);
      return;
    }

    const result = await finalizePostClassNotes(
      db.collection("sessions").doc(sessionId),
      GEMINI_API_KEY.value(),
      undefined,
      { retryFailed: true, requireTranscriptComplete: true },
    );
    if (result === "error" || result === "deferred") {
      throw new Error(`Daily post-class finalization requires retry (${result}) for ${sessionId}.`);
    }
  },
);
