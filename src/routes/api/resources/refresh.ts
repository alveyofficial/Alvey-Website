/**
 * POST /api/resources/refresh
 *
 * Admin-only endpoint that immediately clears the Drive resources cache
 * so the next GET /api/resources re-fetches from Drive.
 *
 * Useful after uploading new PDFs to Google Drive.
 *
 * Requires: Authorization: Bearer <admin ID token>
 */
import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/resources/refresh")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { adminAuth } = await import("@/lib/firebase-admin");
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();

        if (!token) {
          return Response.json({ error: "Unauthorized." }, { status: 401 });
        }

        try {
          const decoded = await adminAuth.verifyIdToken(token, true);
          if (decoded.admin !== true) {
            return Response.json(
              { error: "Admin privileges required." },
              { status: 403 },
            );
          }
        } catch {
          return Response.json({ error: "Forbidden." }, { status: 403 });
        }

        const { clearResourcesCache } = await import("@/routes/api/resources");
        clearResourcesCache();

        return Response.json(
          { ok: true, message: "Drive resources cache cleared." },
          {
            status: 200,
            headers: { "cache-control": "no-store" },
          },
        );
      },
    },
  },
});
