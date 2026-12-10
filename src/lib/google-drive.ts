/**
 * Google Drive client — server-side only.
 * Lazily initialized from environment variables.
 * Never import this from client-side code.
 *
 * Required env vars:
 *   GOOGLE_SERVICE_ACCOUNT_EMAIL  — service account client_email
 *   GOOGLE_PRIVATE_KEY            — service account private_key (may have literal \n)
 *   DRIVE_COMPLETED_FOLDER_ID     — root folder ID for Completed Resources
 */
import { google } from "googleapis";
import type { drive_v3 } from "googleapis";

export const DRIVE_ROOT_FOLDER_ID =
  process.env.DRIVE_COMPLETED_FOLDER_ID ?? "";

let _drive: drive_v3.Drive | null = null;

export function getDriveClient(): drive_v3.Drive {
  if (_drive) return _drive;

  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL ?? "";
  const rawKey = process.env.GOOGLE_PRIVATE_KEY ?? "";
  // Normalize the key regardless of how it was stored:
  // - If stored with literal \n (escaped), replace them with real newlines
  // - If stored with real newlines already, leave it alone
  // - Strip any surrounding quotes that some secret managers add
  const key = rawKey
    .replace(/^["']|["']$/g, "")   // strip surrounding quotes
    .replace(/\\n/g, "\n");        // convert literal \n to real newlines

  if (!email || !key || !DRIVE_ROOT_FOLDER_ID) {
    console.warn(
      "[google-drive] Missing one or more required env vars: " +
        "GOOGLE_SERVICE_ACCOUNT_EMAIL, GOOGLE_PRIVATE_KEY, DRIVE_COMPLETED_FOLDER_ID",
    );
  }

  const auth = new google.auth.JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/drive.readonly"],
  });

  _drive = google.drive({ version: "v3", auth });
  return _drive;
}
