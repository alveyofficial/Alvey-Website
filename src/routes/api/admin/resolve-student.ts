/**
 * POST /api/admin/resolve-student
 *
 * Looks up a Firebase Auth user by email and returns their UID.
 * Requires a valid Firebase ID token in the Authorization header.
 */

import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/admin/resolve-student")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Dynamic import so firebase-admin is never loaded during SSR page renders
        const { adminAuth } = await import("@/lib/firebase-admin");
        try {
          const { email } = await request.json();

          if (!email || typeof email !== "string") {
            return Response.json({ error: "Email is required." }, { status: 400 });
          }

          const authHeader = request.headers.get("authorization");
          const jwt = authHeader?.replace(/^Bearer\s+/i, "").trim();

          if (!jwt) {
            return Response.json({ error: "Unauthorized." }, { status: 401 });
          }

          try {
            const caller = await adminAuth.verifyIdToken(jwt, true);
            if (caller.admin !== true) {
              return Response.json({ error: "Admin privileges are required." }, { status: 403 });
            }
          } catch {
            return Response.json({ error: "Forbidden." }, { status: 403 });
          }

          const user = await adminAuth.getUserByEmail(email.trim());

          return Response.json({
            userId: user.uid,
            email: user.email || "",
            name: user.displayName || "",
          });
        } catch (error) {
          if ((error as { code?: string })?.code === "auth/user-not-found") {
            return Response.json({ error: "No Firebase Auth user exists with that email." }, { status: 404 });
          }
          console.error("Resolve student failed:", error);
          return Response.json(
            {
              error:
                error instanceof Error ? error.message : "Failed to resolve student.",
            },
            { status: 500 },
          );
        }
      },
    },
  },
});
