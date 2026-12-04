/**
 * POST /api/public/newsletter/subscribe
 *
 * Subscribes an email address to the Alvey newsletter.
 * Runs server-side only — uses the Firebase Admin SDK.
 */

import { createFileRoute } from "@tanstack/react-router";
import { createHash, randomBytes } from "node:crypto";

export const Route = createFileRoute("/api/public/newsletter/subscribe")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        const headers = { "content-type": "application/json" };

        try {
          const { adminDb } = await import("@/lib/firebase-admin");

          let body: any;
          try {
            body = await request.json();
          } catch {
            return Response.json({ error: "Invalid request body" }, { status: 400 });
          }

          const email =
            typeof body?.email === "string"
              ? body.email.trim().toLowerCase()
              : "";

          if (
            email.length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
          ) {
            return Response.json(
              { error: "A valid email address is required" },
              { status: 400, headers }
            );
          }

          const token = randomBytes(32).toString("hex");
          const tokenHash = createHash("sha256").update(token).digest("hex");

          const existing = await adminDb
            .collection("newsletter_subscribers")
            .where("email", "==", email)
            .limit(1)
            .get();

          if (!existing.empty) {
            const doc = existing.docs[0];

            if (doc.data().status === "subscribed") {
              return Response.json({
                ok: true,
                message: "You're already subscribed.",
              });
            }

            await doc.ref.update({
              status: "subscribed",
              unsubscribeTokenHash: tokenHash,
              resubscribedAt: new Date().toISOString(),
            });

            return Response.json({ ok: true });
          }

          await adminDb.collection("newsletter_subscribers").add({
            email,
            status: "subscribed",
            unsubscribeTokenHash: tokenHash,
            subscribedAt: new Date().toISOString(),
          });

          return Response.json({ ok: true }, { status: 201 });
        } catch (error) {
          console.error("Newsletter subscribe error:", error);
          return Response.json(
            { error: "Internal server error" },
            { status: 500, headers }
          );
        }
      },
    },
  },
});
