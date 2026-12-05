/**
 * blog-scheduler — Firebase Cloud Function (v2 Scheduler)
 *
 * Runs every 5 minutes and publishes any blog post whose
 * status === "scheduled" and scheduledAt <= now.
 *
 * The core logic is split into a pure helper (computeDueUpdates) so it can
 * be unit-tested without Firebase (see test-logic.cjs).
 */

const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const { getApps, initializeApp } = require("firebase-admin/app");
const { getFirestore } = require("firebase-admin/firestore");

if (!getApps().length) {
  initializeApp();
}

// ---------------------------------------------------------------------------
// Pure logic — no Firebase imports, fully testable
// ---------------------------------------------------------------------------

/**
 * Given an array of post objects, returns those that are due to be published.
 *
 * @param {Array<{id: string, status: string, scheduledAt: string}>} posts
 * @param {string} nowIso  Current time as ISO-8601 UTC string
 * @returns {{id: string, publishedAt: string}[]}
 */
function computeDueUpdates(posts, nowIso) {
  return posts
    .filter((post) => {
      if (post.status !== "scheduled") return false;
      if (typeof post.scheduledAt !== "string" || !post.scheduledAt) return false;
      // ISO string comparison is safe when both are UTC and fixed-width
      return post.scheduledAt <= nowIso;
    })
    .map((post) => ({ id: post.id, publishedAt: nowIso }));
}

exports.computeDueUpdates = computeDueUpdates;

// ---------------------------------------------------------------------------
// Firebase side — queries Firestore and flips posts to published
// ---------------------------------------------------------------------------

/**
 * Queries blog_posts for all scheduled posts, filters to those due,
 * and updates each to status=published with publishedAt=nowIso.
 *
 * @param {import("firebase-admin/firestore").Firestore} db
 * @param {string} nowIso
 */
async function publishDuePosts(db, nowIso) {
  const snap = await db
    .collection("blog_posts")
    .where("status", "==", "scheduled")
    .get();

  if (snap.empty) {
    logger.info("[blog-scheduler] No scheduled posts found");
    return 0;
  }

  const posts = snap.docs.map((d) => ({
    id: d.id,
    status: d.data().status,
    scheduledAt: d.data().scheduledAt,
  }));

  const due = computeDueUpdates(posts, nowIso);

  if (due.length === 0) {
    logger.info("[blog-scheduler] No posts due yet", {
      scheduled: posts.length,
      nowIso,
    });
    return 0;
  }

  // Batch writes (max 500 per batch, more than enough for a blog)
  const batch = db.batch();
  for (const update of due) {
    batch.update(db.collection("blog_posts").doc(update.id), {
      status: "published",
      publishedAt: update.publishedAt,
    });
  }
  await batch.commit();

  logger.info("[blog-scheduler] Published due posts", {
    count: due.length,
    ids: due.map((u) => u.id),
  });

  return due.length;
}

exports.publishDuePosts = publishDuePosts;

// ---------------------------------------------------------------------------
// Scheduled Cloud Function — every 5 minutes, UTC
// ---------------------------------------------------------------------------

exports.blogScheduler = onSchedule(
  {
    schedule: "every 5 minutes",
    region: "me-central1",
    timeZone: "Etc/UTC",
  },
  async () => {
    const nowIso = new Date().toISOString();
    const count = await publishDuePosts(getFirestore(), nowIso);
    logger.info("[blog-scheduler] Run complete", { published: count, nowIso });
  }
);
