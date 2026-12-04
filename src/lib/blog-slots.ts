/**
 * Blog posting slots — pure scheduling algorithm.
 *
 * No Firebase, no window access: safe to import during SSR and from scripts.
 * A "slot" is a recurring weekly wall-clock time in a configured IANA
 * timezone (e.g. Monday 08:00 Asia/Dubai). `nextOccurrences` turns slots
 * into concrete UTC instants; `findNextFreeSlot` walks that stream and
 * skips instants already taken by a scheduled post.
 */

import { addWeeks, format, setISODay } from "date-fns";
import { TZDate } from "@date-fns/tz";

export interface BlogPostingSlots {
  /** ISO weekday: 1 = Monday .. 7 = Sunday */
  slots: { day: number; time: string }[];
  /** IANA timezone name, e.g. "Asia/Dubai" */
  timezone: string;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;
/** Look-ahead horizon (weeks) when scanning occurrences. */
const MAX_WEEKS = 5 * 53;

function isValidTimezone(timezone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timezone }).format();
    return true;
  } catch {
    return false;
  }
}

/** Resolves the timezone, falling back to UTC (with a warning) when invalid. */
function resolveTimezone(timezone: string): string {
  const tz = timezone?.trim();
  if (!tz) return "UTC";
  if (!isValidTimezone(tz)) {
    console.warn(`[blog-slots] Unknown timezone "${tz}" — treating as UTC.`);
    return "UTC";
  }
  return tz;
}

function parseSlots(config: BlogPostingSlots): { day: number; time: string }[] {
  if (!Array.isArray(config?.slots)) return [];
  return config.slots.filter((slot) => {
    const day = Number(slot?.day);
    if (!Number.isInteger(day) || day < 1 || day > 7) return false;
    if (typeof slot?.time !== "string" || !TIME_PATTERN.test(slot.time)) return false;
    return true;
  });
}

/**
 * Builds the UTC instant for a slot on a specific week.
 * `weekStart` is the slot's date in the current week, in the slot's timezone.
 */
function slotInstant(
  weekStart: Date,
  weekOffset: number,
  time: string,
  timezone: string,
): Date {
  const date = addWeeks(weekStart, weekOffset);
  const [hours, minutes] = time.split(":").map(Number);
  // TZDate's numeric constructor interprets the components as wall-clock
  // time in `timezone`; its timestamp is the corresponding UTC instant.
  const zoned = new TZDate(
    date.getFullYear(),
    date.getMonth(),
    date.getDate(),
    hours,
    minutes,
    0,
    0,
    timezone,
  );
  return new Date(zoned.getTime());
}

/**
 * Returns the next `count` occurrence instants (ascending, deduped)
 * at or after `from`. Two slots can resolve to the same instant
 * (e.g. different timezones crossing midnight), so duplicates are removed.
 */
export function nextOccurrences(
  config: BlogPostingSlots,
  from: Date,
  count: number,
): Date[] {
  const parsed = parseSlots(config);
  if (parsed.length === 0 || count <= 0) return [];

  const timezone = resolveTimezone(config.timezone);
  // Wall-clock "now" in the configured timezone.
  const zonedFrom = TZDate.tz(timezone, from.getTime());

  const occurrences: Date[] = [];
  for (const slot of parsed) {
    const weekStart = setISODay(zonedFrom, slot.day);
    let found = 0;
    for (let weekOffset = 0; weekOffset <= MAX_WEEKS; weekOffset++) {
      const candidate = slotInstant(weekStart, weekOffset, slot.time, timezone);
      if (candidate.getTime() >= from.getTime()) {
        occurrences.push(candidate);
        found++;
        if (found >= count) break;
      }
    }
  }

  const unique = [...new Map(occurrences.map((d) => [d.toISOString(), d])).values()];
  unique.sort((a, b) => a.getTime() - b.getTime());
  return unique.slice(0, count);
}

/**
 * First occurrence (>= `from` + 60s buffer) whose UTC ISO string is not
 * already taken by a scheduled post. Returns null when no slots are
 * configured (or none free within the look-ahead horizon).
 */
export function findNextFreeSlot(
  config: BlogPostingSlots,
  occupiedIsoSet: Set<string>,
  from: Date,
): Date | null {
  const threshold = new Date(from.getTime() + 60_000);
  let batch = 16;
  while (batch <= 4096) {
    const occurrences = nextOccurrences(config, threshold, batch);
    if (occurrences.length === 0) return null;
    const free = occurrences.find((d) => !occupiedIsoSet.has(d.toISOString()));
    if (free) return free;
    if (occurrences.length < batch) return null; // horizon exhausted
    batch *= 4;
  }
  return null;
}

/**
 * Human preview, e.g. "Mon 15 Dec, 08:00 (Asia/Dubai)".
 * `timezone` defaults to the slot's timezone; pass a label override as needed.
 */
export function formatSlotPreview(date: Date, timezone: string): string {
  const tz = resolveTimezone(timezone);
  const zoned = TZDate.tz(tz, date.getTime());
  return `${format(zoned, "EEE d MMM, HH:mm")} (${tz})`;
}
