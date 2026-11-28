/**
 * functions/src/classroom/ingestSessionEnd.ts
 *
 * Webhook called by the Pipecat agent when a session ends.
 * Receives a provider-agnostic payload, verifies the HMAC signature,
 * marks the session as ended, stores the raw transcript, and delegates
 * structured post-class notes generation to the shared finalizer.
 */

import { onRequest } from "firebase-functions/v2/https";
import { defineSecret } from "firebase-functions/params";
import * as admin from "firebase-admin";
import * as crypto from "crypto";
import * as logger from "firebase-functions/logger";
import { finalizePostClassNotes } from "./postClassNotes.js";

// ---------------------------------------------------------------------------
// Secrets
// ---------------------------------------------------------------------------

const WEBHOOK_SECRET = defineSecret("SESSION_WEBHOOK_SECRET");
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

// ---------------------------------------------------------------------------
// Admin SDK initialisation (idempotent)
// ---------------------------------------------------------------------------

if (!admin.apps.length) {
  admin.initializeApp();
}

const db = admin.firestore();

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface SessionEndPayload {
  sessionId: string;
  rawTranscript?: unknown;
  duration: number;       // seconds
  participants: string[]; // Firebase UIDs
}

// ---------------------------------------------------------------------------
// Cloud Function
// ---------------------------------------------------------------------------

export const ingestSessionEnd = onRequest(
  {
    secrets: [WEBHOOK_SECRET, GEMINI_API_KEY],
    cors: false,
    timeoutSeconds: 120, // Gemini call can take ~30s on long transcripts
  },
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    // -- HMAC signature verification ----------------------------------------
    const signature = req.headers["x-alvey-signature"] as string | undefined;
    if (!signature) {
      logger.warn("Missing X-Alvey-Signature header");
      res.status(401).json({ error: "Missing signature" });
      return;
    }

    const secret = WEBHOOK_SECRET.value();
    const bodyStr = JSON.stringify(req.body);
    const expected = crypto
      .createHmac("sha256", secret)
      .update(bodyStr)
      .digest("hex");

    let sigValid = false;
    try {
      sigValid = crypto.timingSafeEqual(
        Buffer.from(signature, "hex"),
        Buffer.from(expected, "hex"),
      );
    } catch {
      sigValid = false;
    }

    if (!sigValid) {
      logger.warn("Invalid webhook signature");
      res.status(401).json({ error: "Invalid signature" });
      return;
    }

    // -- Validate payload ----------------------------------------------------
    const payload = req.body as SessionEndPayload;
    const { sessionId, rawTranscript, duration, participants } = payload;

    if (!sessionId) {
      res.status(400).json({ error: "sessionId is required" });
      return;
    }

    // -- Look up session -----------------------------------------------------
    const sessionRef = db.collection("sessions").doc(sessionId);
    const sessionSnap = await sessionRef.get();

    if (!sessionSnap.exists) {
      logger.error(`Session not found: ${sessionId}`);
      res.status(404).json({ error: "Session not found" });
      return;
    }

    const hasAgentTranscript = Array.isArray(rawTranscript);
    const expectedEntryCount = hasAgentTranscript ? rawTranscript.length : undefined;
    const persistedTranscript = await sessionRef.collection("transcript").get();
    const allocatedSequence = sessionSnap.get("transcriptSequence");
    const persistedSequenceCount = typeof allocatedSequence === "number"
      ? allocatedSequence
      : 0;
    const transcriptComplete = hasAgentTranscript &&
      persistedTranscript.size === expectedEntryCount &&
      persistedSequenceCount === persistedTranscript.size;

    // -- Mark session as ended -----------------------------------------------
    await sessionRef.update({
      status: "ended",
      endedAt: admin.firestore.FieldValue.serverTimestamp(),
      duration: duration ?? 0,
      participantUids: participants ?? [],
      transcriptComplete,
      ...(expectedEntryCount === undefined ? {} : { transcriptExpectedCount: expectedEntryCount }),
    });

    // -- Store raw transcript ------------------------------------------------
    await sessionRef.collection("post_class_notes").doc("raw").set({
      rawTranscript: Array.isArray(rawTranscript) ? rawTranscript : [],
      status: "pending_summary",
      receivedAt: admin.firestore.FieldValue.serverTimestamp(),
    });

    logger.info(`Session ${sessionId} ended and transcript stored.`);

    // Respond immediately so the agent process is not blocked
    res.status(200).json({ ok: true, sessionId });

    // The finalizer reads transcript documents from Firestore. The webhook's
    // transcript is used only to detect whether persistence is incomplete.
    try {
      const result = await finalizePostClassNotes(
        sessionRef,
        GEMINI_API_KEY.value(),
        expectedEntryCount,
        {
          requireTranscriptComplete: true,
          retryFailed: true,
        },
      );

      logger.info(`Post-class notes finalizer result for ${sessionId}: ${result}`);
    } catch (err) {
      logger.error(`Could not start post-class notes finalization for ${sessionId}:`, err);
    }
  },
);
