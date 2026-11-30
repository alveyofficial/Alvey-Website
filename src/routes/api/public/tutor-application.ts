import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { createFileRoute } from "@tanstack/react-router";

const json = (body: Record<string, unknown>, status = 200) =>
  Response.json(body, { status });

async function verifyBearerUser(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const token = authorization.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;

  const { adminAuth } = await import("@/lib/firebase-admin");
  const decoded = await adminAuth.verifyIdToken(token, true);
  const user = await adminAuth.getUser(decoded.uid);
  if (user.disabled) throw new Error("This account is disabled.");
  return { uid: user.uid };
}

function hashLinkToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export const Route = createFileRoute("/api/public/tutor-application")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        try {
          const body = await request.json();

          if (body?.action === "link") {
            const { adminDb } = await import("@/lib/firebase-admin");
            const applicant = await verifyBearerUser(request);
            if (!applicant) return json({ error: "Sign in to link this application." }, 401);

            const applicationId = typeof body.applicationId === "string" ? body.applicationId.trim() : "";
            const linkToken = typeof body.linkToken === "string" ? body.linkToken : "";
            if (!applicationId || !linkToken || linkToken.length > 200) {
              return json({ error: "A valid application link is required." }, 400);
            }

            const ref = adminDb.collection("tutor_applications").doc(applicationId);
            const now = Date.now();
            const suppliedHash = Buffer.from(hashLinkToken(linkToken), "hex");
            const transactionResult = await adminDb.runTransaction(async (transaction) => {
              const snapshot = await transaction.get(ref);
              if (!snapshot.exists) return "not-found" as const;
              const data = snapshot.data()!;
              if (data.identityVerified === true || (typeof data.applicantUserId === "string" && data.applicantUserId)) {
                return "already-linked" as const;
              }
              if (typeof data.identityLinkTokenHash !== "string" ||
                  typeof data.identityLinkExpiresAt !== "number" ||
                  data.identityLinkExpiresAt < now) {
                return "expired" as const;
              }
              const storedHash = Buffer.from(data.identityLinkTokenHash, "hex");
              if (storedHash.length !== suppliedHash.length || !timingSafeEqual(storedHash, suppliedHash)) {
                return "invalid-token" as const;
              }

              transaction.update(ref, {
                applicantUserId: applicant.uid,
                identityVerified: true,
                identityLinkedAt: new Date(now).toISOString(),
                identityLinkTokenHash: null,
                identityLinkExpiresAt: null,
              });
              return "linked" as const;
            });

            if (transactionResult === "not-found") return json({ error: "Application not found." }, 404);
            if (transactionResult === "already-linked") return json({ error: "This application is already linked to an account." }, 409);
            if (transactionResult === "expired") return json({ error: "This application link has expired. Please submit the application again while signed in." }, 410);
            if (transactionResult === "invalid-token") return json({ error: "The application link is invalid." }, 403);
            return json({ ok: true });
          }

          if (body?.action !== "submit" || !body.application || typeof body.application !== "object" || Array.isArray(body.application)) {
            return json({ error: "Invalid tutor application." }, 400);
          }

          const applicant = await verifyBearerUser(request);
          const submitted = { ...body.application } as Record<string, unknown>;
          for (const field of [
            "applicantUserId", "applicant_user_id", "identityVerified", "identityLinkedAt",
            "identityLinkTokenHash", "identityLinkExpiresAt", "status", "isDeleted",
            "createdAt", "updatedAt", "_createdAt", "reviewedAt", "reviewedBy",
            "internalNotes", "internal_notes", "authUserId", "role", "active", "verified",
          ]) delete submitted[field];

          if (typeof submitted.email !== "string" || !submitted.email.trim() ||
              typeof submitted.fullName !== "string" || !submitted.fullName.trim()) {
            return json({ error: "Full name and email are required." }, 400);
          }

          if (submitted.track === "effat" && !applicant) {
            return json({ error: "Sign in to submit an Effat tutor application." }, 401);
          }

          if (submitted.track === "effat") {
            if (typeof submitted.effatEmail !== "string" || !submitted.effatEmail.trim()) {
              return json({ error: "Effat University email is required." }, 400);
            }
            if (!Array.isArray(submitted.courses) || submitted.courses.length === 0) {
              return json({ error: "At least one course is required." }, 400);
            }
          }

          const { adminDb } = await import("@/lib/firebase-admin");
          const isEffat = submitted.track === "effat";
          const collectionName = isEffat ? "effat_tutor_applications" : "tutor_applications";
          const ref = adminDb.collection(collectionName).doc();
          const now = new Date().toISOString();
          const record: Record<string, unknown> = {
            ...submitted,
            applicantUserId: applicant?.uid ?? null,
            status: "pending",
            _createdAt: now,
            createdAt: now,
            updatedAt: now,
          };

          // IGCSE track: add identity linking fields (not needed for Effat which always requires auth)
          let linkToken: string | undefined;
          if (!isEffat) {
            record.identityVerified = Boolean(applicant);
            record.isDeleted = false;
            if (!applicant) {
              linkToken = randomBytes(32).toString("base64url");
              record.identityLinkTokenHash = hashLinkToken(linkToken);
              record.identityLinkExpiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;
            }
          }

          await ref.create(record);
          return json({ applicationId: ref.id, ...(linkToken ? { linkToken } : {}) }, 201);
        } catch (error) {
          const message = error instanceof Error ? error.message : "Request failed.";
          if (message.includes("Firebase ID token") || message.includes("auth/")) {
            return json({ error: "The sign-in token is invalid or expired. Please sign in and try again." }, 401);
          }
          console.error("Tutor application identity route failed:", error);
          return json({ error: "Unable to submit or link the tutor application." }, 500);
        }
      },
    },
  },
});
