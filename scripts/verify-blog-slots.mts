/**
 * Verification script for the blog posting-slot algorithm
 * (src/lib/blog-slots.ts). Implements the 8-case test table from
 * .agents/tasks/plan.md. Run with: npx tsx scripts/verify-blog-slots.mts
 */

import {
  findNextFreeSlot,
  formatSlotPreview,
  nextOccurrences,
  type BlogPostingSlots,
} from "../src/lib/blog-slots";

let failures = 0;

function check(
  name: string,
  condition: boolean,
  detail?: string,
): void {
  if (condition) {
    console.log(`PASS  ${name}`);
  } else {
    failures++;
    console.log(`FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

function iso(d: Date | null): string | null {
  return d ? d.toISOString() : null;
}

const d = (s: string) => new Date(s);

// --- Case 1: basic next-week occurrence ---
{
  const config: BlogPostingSlots = {
    slots: [
      { day: 1, time: "08:00" },
      { day: 3, time: "08:00" },
    ],
    timezone: "UTC",
  };
  const result = findNextFreeSlot(config, new Set(), d("2025-12-10T09:00:00Z"));
  check(
    "case 1: next free slot is Mon 2025-12-15 08:00Z",
    iso(result) === "2025-12-15T08:00:00.000Z",
    `got ${iso(result)}`,
  );
  const occurrences = nextOccurrences(config, d("2025-12-10T09:00:00Z"), 4);
  check(
    "case 1b: next 4 occurrences merge both slots in order",
    occurrences.map((x) => x.toISOString()).join(" ") ===
      [
        "2025-12-15T08:00:00.000Z",
        "2025-12-17T08:00:00.000Z",
        "2025-12-22T08:00:00.000Z",
        "2025-12-24T08:00:00.000Z",
      ].join(" "),
    `got ${occurrences.map((x) => x.toISOString()).join(" ")}`,
  );
}

// --- Case 2: today's slot, later in the day ---
{
  const config: BlogPostingSlots = {
    slots: [
      { day: 1, time: "08:00" },
      { day: 3, time: "08:00" },
    ],
    timezone: "UTC",
  };
  const result = findNextFreeSlot(config, new Set(), d("2025-12-10T07:00:00Z"));
  check(
    "case 2: today's later slot picked",
    iso(result) === "2025-12-10T08:00:00.000Z",
    `got ${iso(result)}`,
  );
}

// --- Case 3: occupied occurrence is skipped ---
{
  const config: BlogPostingSlots = {
    slots: [
      { day: 1, time: "08:00" },
      { day: 3, time: "08:00" },
    ],
    timezone: "UTC",
  };
  const result = findNextFreeSlot(
    config,
    new Set(["2025-12-15T08:00:00.000Z"]),
    d("2025-12-10T09:00:00Z"),
  );
  check(
    "case 3: occupied Mon 15 Dec skipped, Wed 17 Dec returned",
    iso(result) === "2025-12-17T08:00:00.000Z",
    `got ${iso(result)}`,
  );
}

// --- Case 4: timezone conversion Asia/Dubai (+04) ---
{
  const config: BlogPostingSlots = {
    slots: [{ day: 1, time: "08:00" }],
    timezone: "Asia/Dubai",
  };
  const result = findNextFreeSlot(config, new Set(), d("2025-12-12T00:00:00Z"));
  check(
    "case 4: Mon 08:00 Asia/Dubai -> 04:00Z",
    iso(result) === "2025-12-15T04:00:00.000Z",
    `got ${iso(result)}`,
  );
  const preview = formatSlotPreview(result!, "Asia/Dubai");
  check(
    "case 4b: preview renders 'Mon 15 Dec, 08:00 (Asia/Dubai)'",
    preview === "Mon 15 Dec, 08:00 (Asia/Dubai)",
    `got "${preview}"`,
  );
}

// --- Case 5: Sunday 23:00 New York crosses midnight into Monday UTC ---
{
  const config: BlogPostingSlots = {
    slots: [{ day: 7, time: "23:00" }],
    timezone: "America/New_York",
  };
  const result = findNextFreeSlot(config, new Set(), d("2025-12-12T12:00:00Z"));
  check(
    "case 5: Sun 23:00 EST -> Mon 04:00Z",
    iso(result) === "2025-12-15T04:00:00.000Z",
    `got ${iso(result)}`,
  );
}

// --- Case 6: DST awareness (Europe/London BST = UTC+1) ---
{
  const config: BlogPostingSlots = {
    slots: [{ day: 1, time: "08:00" }],
    timezone: "Europe/London",
  };
  const result = findNextFreeSlot(config, new Set(), d("2025-07-01T12:00:00Z"));
  check(
    "case 6: Mon 08:00 BST -> 07:00Z",
    iso(result) === "2025-07-07T07:00:00.000Z",
    `got ${iso(result)}`,
  );
}

// --- Case 7: no slots configured -> null ---
{
  const config: BlogPostingSlots = { slots: [], timezone: "UTC" };
  const result = findNextFreeSlot(config, new Set(), d("2025-12-10T09:00:00Z"));
  check("case 7: empty config returns null", result === null, `got ${iso(result)}`);
  const occurrences = nextOccurrences(config, new Date(), 3);
  check("case 7b: nextOccurrences is [] for empty config", occurrences.length === 0);
}

// --- Case 8: invalid timezone -> UTC fallback, never throws ---
{
  const config: BlogPostingSlots = {
    slots: [{ day: 1, time: "08:00" }],
    timezone: "Not/AZone",
  };
  let result: Date | null = null;
  let threw = false;
  const originalWarn = console.warn;
  let warned = false;
  console.warn = () => {
    warned = true;
  };
  try {
    result = findNextFreeSlot(config, new Set(), d("2025-12-10T09:00:00Z"));
  } catch {
    threw = true;
  } finally {
    console.warn = originalWarn;
  }
  check("case 8: invalid tz does not throw", !threw);
  check(
    "case 8b: invalid tz treated as UTC",
    iso(result) === "2025-12-15T08:00:00.000Z",
    `got ${iso(result)}`,
  );
  check("case 8c: fallback warns once", warned);
}

if (failures > 0) {
  console.log(`\n${failures} check(s) FAILED`);
  process.exit(1);
}
console.log("\nAll checks PASSED");
