/**
 * GET /api/resources/stream/:fileId
 *
 * Streams a Drive PDF to an authenticated user.
 *
 * Security:
 *  1. Firebase ID token verification (Authorization: Bearer)
 *  2. File origin check — fileId must be in the allowedFileIds set populated
 *     by the resources cache. Falls back to parent-walk when cache is cold.
 *  3. Response headers prevent caching and prompt inline display.
 */
import { createFileRoute } from "@tanstack/react-router";
import { Readable } from "node:stream";

export const Route = createFileRoute("/api/resources/stream/$fileId")({
  server: {
    handlers: {
      GET: async ({ params, request }) => {
        const { fileId } = params;

        // ── 1. Auth ──────────────────────────────────────────────────────────
        const { adminAuth } = await import("@/lib/firebase-admin");
        const authHeader = request.headers.get("authorization") ?? "";
        const token = authHeader.replace(/^Bearer\s+/i, "").trim();

        if (!token) {
          return Response.json({ error: "Unauthorized." }, { status: 401 });
        }

        try {
          await adminAuth.verifyIdToken(token, true);
        } catch {
          return Response.json({ error: "Unauthorized." }, { status: 401 });
        }

        // ── 2. Origin check ──────────────────────────────────────────────────
        const { getDriveClient, DRIVE_ROOT_FOLDER_ID } = await import(
          "@/lib/google-drive"
        );
        // Dynamic import to avoid circular dep — resources.ts is a route module
        const { allowedFileIds } = await import("@/routes/api/resources");
        const drive = getDriveClient();

        if (allowedFileIds.size > 0) {
          // Fast path — cache is warm
          if (!allowedFileIds.has(fileId)) {
            return Response.json({ error: "Access denied." }, { status: 403 });
          }
        } else {
          // Cache is cold — walk parents (max 5 levels)
          let found = false;
          let currentId: string = fileId;

          for (let depth = 0; depth < 5; depth++) {
            let parentsRaw: string[] | null = null;
            try {
              const meta = await drive.files.get({
                fileId: currentId,
                fields: "id,parents",
              });
              parentsRaw = meta.data.parents ?? null;
            } catch {
              break;
            }

            if (!parentsRaw) break;

            if (parentsRaw.includes(DRIVE_ROOT_FOLDER_ID)) {
              found = true;
              break;
            }

            // Move up one level (check first parent only)
            currentId = parentsRaw[0];
          }

          if (!found) {
            return Response.json({ error: "Access denied." }, { status: 403 });
          }
        }

        // ── 3. Stream ────────────────────────────────────────────────────────
        try {
          const driveRes = await drive.files.get(
            { fileId, alt: "media" },
            { responseType: "stream" },
          );

          // Bridge Node.js Readable → Web Streams ReadableStream
          const nodeReadable = driveRes.data as NodeJS.ReadableStream;
          const webStream = Readable.toWeb(
            Readable.from(nodeReadable),
          ) as ReadableStream;

          return new Response(webStream, {
            status: 200,
            headers: {
              "Content-Type": "application/pdf",
              "Content-Disposition": "inline",
              "Cache-Control": "private, no-store",
              "X-Content-Type-Options": "nosniff",
            },
          });
        } catch (err) {
          console.error("[api/resources/stream] Drive stream error:", err);
          return Response.json(
            { error: "Failed to stream file." },
            { status: 500 },
          );
        }
      },
    },
  },
});
