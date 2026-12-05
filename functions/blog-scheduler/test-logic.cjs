/**
 * test-logic.cjs — pure-logic unit tests for blog-scheduler
 *
 * No Firebase dependencies. Run with:
 *   node functions/blog-scheduler/test-logic.cjs
 */

"use strict";

const { computeDueUpdates } = require("./index.js");

let passed = 0;
let failed = 0;

function assert(condition, label) {
  if (condition) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.error(`  ✗ ${label}`);
    failed++;
  }
}

const NOW = "2025-12-15T08:05:00.000Z";

// --- Test 1: post exactly at due time is published ---
{
  const posts = [
    { id: "a", status: "scheduled", scheduledAt: "2025-12-15T08:00:00.000Z" },
  ];
  const due = computeDueUpdates(posts, NOW);
  assert(due.length === 1, "Test 1: due post is returned");
  assert(due[0].id === "a", "Test 1: correct id");
  assert(due[0].publishedAt === NOW, "Test 1: publishedAt equals nowIso");
}

// --- Test 2: future post is NOT published ---
{
  const posts = [
    { id: "b", status: "scheduled", scheduledAt: "2025-12-15T09:00:00.000Z" },
  ];
  const due = computeDueUpdates(posts, NOW);
  assert(due.length === 0, "Test 2: future post not returned");
}

// --- Test 3: already-published post is not returned ---
{
  const posts = [
    { id: "c", status: "published", scheduledAt: "2025-12-15T07:00:00.000Z" },
  ];
  const due = computeDueUpdates(posts, NOW);
  assert(due.length === 0, "Test 3: published post not returned");
}

// --- Test 4: draft post is not returned ---
{
  const posts = [
    { id: "d", status: "draft", scheduledAt: "2025-12-15T07:00:00.000Z" },
  ];
  const due = computeDueUpdates(posts, NOW);
  assert(due.length === 0, "Test 4: draft post not returned");
}

// --- Test 5: missing scheduledAt is skipped ---
{
  const posts = [
    { id: "e", status: "scheduled", scheduledAt: undefined },
    { id: "f", status: "scheduled", scheduledAt: "" },
  ];
  const due = computeDueUpdates(posts, NOW);
  assert(due.length === 0, "Test 5: posts without scheduledAt are skipped");
}

// --- Test 6: multiple posts, only due ones returned ---
{
  const posts = [
    { id: "g", status: "scheduled", scheduledAt: "2025-12-15T07:00:00.000Z" },
    { id: "h", status: "scheduled", scheduledAt: "2025-12-15T08:05:00.000Z" }, // exactly now
    { id: "i", status: "scheduled", scheduledAt: "2025-12-15T09:00:00.000Z" },
    { id: "j", status: "published",  scheduledAt: "2025-12-15T06:00:00.000Z" },
  ];
  const due = computeDueUpdates(posts, NOW);
  assert(due.length === 2, "Test 6: 2 due posts returned");
  assert(due.some((u) => u.id === "g"), "Test 6: post g returned");
  assert(due.some((u) => u.id === "h"), "Test 6: post h (exactly now) returned");
}

// --- Test 7: empty input ---
{
  const due = computeDueUpdates([], NOW);
  assert(due.length === 0, "Test 7: empty input returns empty");
}

// --- Summary ---
console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) {
  process.exit(1);
}
