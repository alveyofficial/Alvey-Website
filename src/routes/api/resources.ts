/**
 * GET /api/resources
 *
 * Returns the College → Course → PDFs tree sourced from Google Drive.
 *
 * Drive contract:
 *   Alvey x Effat Completed Resources / <College> / <Filename>
 *   (fallback: one extra <Course> subfolder level if present)
 *
 * Filename format:
 *   <COURSE CODE> - <Course Name> - Notes.pdf
 *   <COURSE CODE> - <Course Name> - Practice Questions.pdf
 *
 * Two batch queries (all folders + all PDFs) build the tree in memory.
 * Cached for 10 minutes.
 *
 * Cache-clear:
 *   GET /api/resources?refresh=1  (admin Bearer token)
 *   POST /api/resources/refresh   (admin Bearer token, see refresh.ts)
 */
import { createFileRoute } from "@tanstack/react-router";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface DriveFile {
  fileId: string;
  name: string;
  modifiedTime: string;
}

export interface DriveCourse {
  id: string;
  /** Normalised course code, e.g. "FIN 406" */
  courseCode: string;
  /** Course name, e.g. "International Finance" */
  courseName: string;
  notesPdf: DriveFile | null;
  practiceQuestionsPdf: DriveFile | null;
}

export interface DriveCollege {
  id: string;
  name: string;
  courses: DriveCourse[];
}

export interface ResourcesResponse {
  colleges: DriveCollege[];
  cachedAt: number;
}

// ---------------------------------------------------------------------------
// Module-level cache (lives for the lifetime of the Node process)
// ---------------------------------------------------------------------------

let cache: { data: ResourcesResponse; expiresAt: number } | null = null;
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Set of every Drive PDF file ID that is valid under the root folder.
 * Populated whenever the cache is refreshed.
 * Imported by the stream endpoint for fast origin-verification.
 */
export let allowedFileIds: Set<string> = new Set();

export function clearResourcesCache(): void {
  cache = null;
  allowedFileIds = new Set();
}

// ---------------------------------------------------------------------------
// Filename parsing
// ---------------------------------------------------------------------------

interface ParsedFilename {
  courseCode: string;
  courseName: string;
  docType: "notes" | "practice-questions";
}

/**
 * Normalises a course code: trims, uppercases, collapses internal whitespace
 * to a single space, and ensures exactly one space between the alpha prefix
 * and the numeric suffix (e.g. "fin406" → "FIN 406", "GSTAT  181" → "GSTAT 181").
 */
function normalizeCourseCode(raw: string): string {
  let s = raw.trim().toUpperCase().replace(/\s+/g, " ");
  // Insert a space between letters and digits if missing (FIN406 → FIN 406)
  s = s.replace(/^([A-Z]+)(\d.*)$/, "$1 $2");
  return s;
}

/**
 * Parses a filename like "FIN 406 - International Finance - Notes.pdf".
 * Returns null when the filename doesn't match the contract.
 */
function parsePdfFilename(filename: string): ParsedFilename | null {
  // Strip extension (case-insensitive)
  const base = filename.replace(/\.pdf$/i, "").trim();

  // Primary split: " - " separated into 3 parts
  const parts = base.split(/\s+-\s+/).map((p) => p.trim()).filter(Boolean);

  let courseCodeRaw: string | undefined;
  let courseName: string | undefined;
  let docTypeRaw: string | undefined;

  if (parts.length >= 3) {
    courseCodeRaw = parts[0];
    // Everything between first and last separator is the course name
    // (handles course names containing " - ")
    courseName = parts.slice(1, -1).join(" - ");
    docTypeRaw = parts[parts.length - 1];
  } else {
    // Regex fallback — tolerates minor spacing variations
    const m = base.match(/^(.+?)\s*-\s*(.+?)\s*-\s*(.+?)$/);
    if (!m) return null;
    courseCodeRaw = m[1];
    courseName = m[2];
    docTypeRaw = m[3];
  }

  if (!courseCodeRaw || !courseName || !docTypeRaw) return null;

  const courseCode = normalizeCourseCode(courseCodeRaw);
  if (!courseCode) return null;

  const docTypeNorm = docTypeRaw.trim().toLowerCase();
  let docType: ParsedFilename["docType"];
  if (docTypeNorm === "notes" || docTypeNorm === "note") {
    docType = "notes";
  } else if (
    docTypeNorm === "practice questions" ||
    docTypeNorm === "practice question" ||
    docTypeNorm === "practice" ||
    docTypeNorm === "pq"
  ) {
    docType = "practice-questions";
  } else {
    return null; // unknown doc type
  }

  return { courseCode, courseName, docType };
}

// ---------------------------------------------------------------------------
// Drive batch-query helpers
// ---------------------------------------------------------------------------

interface DriveFolder {
  id: string;
  name: string;
  parents: string[];
}

interface DrivePdf {
  id: string;
  name: string;
  parents: string[];
  modifiedTime: string;
}

/**
 * Lists all immediate children (files or folders) of a given parent folder ID.
 * Uses `'<id>' in parents` so it works for a folder shared with a service account
 * even when the service account has no files in its own Drive.
 */
async function listChildren(
  drive: import("googleapis").drive_v3.Drive,
  parentId: string,
  mimeFilter?: string,
): Promise<{ id: string; name: string; mimeType: string; parents: string[]; modifiedTime: string }[]> {
  const results: { id: string; name: string; mimeType: string; parents: string[]; modifiedTime: string }[] = [];
  let pageToken: string | undefined;
  const mimeClause = mimeFilter ? ` and mimeType='${mimeFilter}'` : "";

  do {
    const res = await drive.files.list({
      q: `'${parentId}' in parents and trashed=false${mimeClause}`,
      fields: "nextPageToken,files(id,name,mimeType,parents,modifiedTime)",
      pageSize: 1000,
      includeItemsFromAllDrives: true,
      supportsAllDrives: true,
      ...(pageToken ? { pageToken } : {}),
    });

    for (const f of res.data.files ?? []) {
      if (f.id && f.name) {
        results.push({
          id: f.id,
          name: f.name,
          mimeType: f.mimeType ?? "",
          parents: f.parents ?? [],
          modifiedTime: f.modifiedTime ?? "",
        });
      }
    }

    pageToken = res.data.nextPageToken ?? undefined;
  } while (pageToken);

  return results;
}

const FOLDER_MIME = "application/vnd.google-apps.folder";
const PDF_MIME = "application/pdf";

/**
 * Fetches all folders and PDFs under the root folder by walking the tree:
 *   root → college folders → (optional course subfolders) → PDFs
 *
 * This approach uses parent-scoped queries so it works when the service account
 * only has access via an explicit share on the root folder (not full Drive access).
 */
async function fetchFoldersAndPdfs(
  drive: import("googleapis").drive_v3.Drive,
  rootFolderId: string,
): Promise<{ folders: Map<string, DriveFolder>; pdfs: DrivePdf[] }> {
  const folders = new Map<string, DriveFolder>();
  const pdfs: DrivePdf[] = [];

  // Level 1: college folders directly under root
  const level1 = await listChildren(drive, rootFolderId, FOLDER_MIME);
  for (const item of level1) {
    folders.set(item.id, { id: item.id, name: item.name, parents: [rootFolderId] });
  }

  // Level 2: for each college folder, fetch its direct children (subfolders + PDFs)
  await Promise.all(
    level1.map(async (college) => {
      const level2 = await listChildren(drive, college.id);
      for (const item of level2) {
        if (item.mimeType === FOLDER_MIME) {
          folders.set(item.id, { id: item.id, name: item.name, parents: [college.id] });
        } else if (item.mimeType === PDF_MIME) {
          pdfs.push({ id: item.id, name: item.name, parents: [college.id], modifiedTime: item.modifiedTime });
        }
      }

      // Level 3: for each subfolder inside the college, fetch its PDFs
      const level2Folders = level2.filter((i) => i.mimeType === FOLDER_MIME);
      await Promise.all(
        level2Folders.map(async (subfolder) => {
          const level3 = await listChildren(drive, subfolder.id, PDF_MIME);
          for (const item of level3) {
            pdfs.push({ id: item.id, name: item.name, parents: [subfolder.id], modifiedTime: item.modifiedTime });
          }
        }),
      );
    }),
  );

  return { folders, pdfs };
}

// ---------------------------------------------------------------------------
// Tree assembly
// ---------------------------------------------------------------------------

/**
 * Collects all folder IDs that represent "course-container" folders:
 * direct children of the college folder (files live directly here), plus
 * their immediate children (one optional <Course> subfolder level).
 */
function courseContainerIds(collegeId: string, folders: Map<string, DriveFolder>): Set<string> {
  const ids = new Set<string>();
  for (const f of folders.values()) {
    if (f.parents.includes(collegeId)) {
      ids.add(f.id);
      // One-level-deep subfolders (optional Course subfolder)
      for (const g of folders.values()) {
        if (g.parents.includes(f.id)) ids.add(g.id);
      }
    }
  }
  return ids;
}

function buildTree(
  rootFolderId: string,
  folders: Map<string, DriveFolder>,
  pdfs: DrivePdf[],
): ResourcesResponse {
  const newAllowedIds = new Set<string>();
  const colleges: DriveCollege[] = [];

  // Pre-compute: for each college folder, the set of folder IDs its PDFs may live in
  for (const college of folders.values()) {
    if (!college.parents.includes(rootFolderId)) continue;

    const containerIds = courseContainerIds(college.id, folders);

    // courseCode -> { courseName, notes?: DrivePdf, pq?: DrivePdf }
    const courseMap = new Map<
      string,
      {
        courseName: string;
        notes: DrivePdf | null;
        pq: DrivePdf | null;
      }
    >();

    for (const pdf of pdfs) {
      // Must live inside this college's container folders
      if (!pdf.parents.some((p) => containerIds.has(p))) continue;

      const parsed = parsePdfFilename(pdf.name);
      if (!parsed) continue; // not a contract-conforming filename

      let entry = courseMap.get(parsed.courseCode);
      if (!entry) {
        entry = { courseName: parsed.courseName, notes: null, pq: null };
        courseMap.set(parsed.courseCode, entry);
      }

      // Keep only the latest modifiedTime per (courseCode, docType)
      if (parsed.docType === "notes") {
        if (!entry.notes || pdf.modifiedTime > entry.notes.modifiedTime) {
          entry.notes = pdf;
          newAllowedIds.add(pdf.id);
        }
      } else {
        if (!entry.pq || pdf.modifiedTime > entry.pq.modifiedTime) {
          entry.pq = pdf;
          newAllowedIds.add(pdf.id);
        }
      }
    }

    // Convert DrivePdf (raw) -> DriveFile (public shape)
    const toDriveFile = (pdf: DrivePdf | null): DriveFile | null =>
      pdf
        ? { fileId: pdf.id, name: pdf.name, modifiedTime: pdf.modifiedTime }
        : null;

    // Build the course list, skipping courses with no PDFs
    const courses: DriveCourse[] = [];
    for (const [courseCode, entry] of courseMap) {
      if (!entry.notes && !entry.pq) continue;
      courses.push({
        id: `${college.id}-${courseCode}`,
        courseCode,
        courseName: entry.courseName,
        notesPdf: toDriveFile(entry.notes),
        practiceQuestionsPdf: toDriveFile(entry.pq),
      });
    }

    // Sort by course code
    courses.sort((a, b) => a.courseCode.localeCompare(b.courseCode));

    // Only include colleges that have at least one course
    if (courses.length > 0) {
      colleges.push({ id: college.id, name: college.name, courses });
    }
  }

  // Replace the exported set atomically
  allowedFileIds = newAllowedIds;

  colleges.sort((a, b) => a.name.localeCompare(b.name));

  return { colleges, cachedAt: Date.now() };
}

// ---------------------------------------------------------------------------
// Main fetch-and-cache function
// ---------------------------------------------------------------------------

async function fetchResourcesFromDrive(): Promise<ResourcesResponse> {
  const { getDriveClient, DRIVE_ROOT_FOLDER_ID } = await import(
    "@/lib/google-drive"
  );

  if (!DRIVE_ROOT_FOLDER_ID) {
    console.error(
      "[api/resources] DRIVE_COMPLETED_FOLDER_ID env var is not set — returning empty college list.",
    );
    return { colleges: [], cachedAt: Date.now() };
  }

  const drive = getDriveClient();

  const { folders, pdfs } = await fetchFoldersAndPdfs(drive, DRIVE_ROOT_FOLDER_ID);

  console.info(
    `[api/resources] Drive walk returned ${folders.size} folders, ${pdfs.length} PDFs for root=${DRIVE_ROOT_FOLDER_ID}`,
  );

  const result = buildTree(DRIVE_ROOT_FOLDER_ID, folders, pdfs);

  if (result.colleges.length === 0) {
    console.warn(
      "[api/resources] Built tree has 0 colleges. " +
        "Check that the service account has Viewer access to the Drive folder " +
        `(root=${DRIVE_ROOT_FOLDER_ID}) and that files follow the naming contract.`,
    );
  }

  return result;
}

async function getResources(forceRefresh = false): Promise<ResourcesResponse> {
  if (!forceRefresh && cache && Date.now() < cache.expiresAt) {
    return cache.data;
  }

  const data = await fetchResourcesFromDrive();
  cache = { data, expiresAt: Date.now() + CACHE_TTL_MS };
  return data;
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export const Route = createFileRoute("/api/resources")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const wantsRefresh = url.searchParams.get("refresh") === "1";

        // Admin-gated cache refresh via ?refresh=1
        if (wantsRefresh) {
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

          clearResourcesCache();
        }

        try {
          const data = await getResources(wantsRefresh);

          return new Response(JSON.stringify(data), {
            status: 200,
            headers: {
              "content-type": "application/json",
              "cache-control": wantsRefresh
                ? "no-store"
                : "public, max-age=600",
            },
          });
        } catch (err) {
          console.error("[api/resources] Drive fetch error:", err);
          return Response.json(
            { error: "Failed to fetch resources." },
            { status: 502 },
          );
        }
      },
    },
  },
});
