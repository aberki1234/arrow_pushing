/**
 * ISO 8601 weeks, counted in UTC (docs/SPEC.md §5, "Weekly return ping").
 *
 * Terms
 *   ISO week       a week from Monday 00:00 to Sunday 24:00; week 1 of a year is the week holding
 *                  that year's first Thursday, so 2026-12-31 lies in 2026-W53 and 2027-01-04 in
 *                  2027-W01.
 *   ISO week text  "2026-W49": the ISO week-numbering year, "-W", the week number in two digits.
 *
 * Every week here is the UTC week, never the learner's local week, so that a device and the
 * server agree on which week a moment belongs to.
 *
 * Method: a week is found from its Thursday, which always lies in the week's own ISO year
 * (ISO 8601's rule, restated). Weeks are compared by the moments their Mondays start.
 */

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const MILLISECONDS_PER_WEEK = 7 * MILLISECONDS_PER_DAY;

/** Days from Monday to Thursday: the Thursday of a week decides its ISO year. */
const MONDAY_TO_THURSDAY_DAYS = 3;

const ISO_WEEK_TEXT_PATTERN = /^(\d{4})-W(\d{2})$/;

/** Monday = 0 … Sunday = 6 (Date's getUTCDay counts Sunday as 0). */
function daysSinceMonday(moment: Date): number {
  return (moment.getUTCDay() + 6) % 7;
}

/** Midnight UTC at the start of the day holding `moment`. */
function startOfUtcDay(moment: Date): Date {
  return new Date(Date.UTC(moment.getUTCFullYear(), moment.getUTCMonth(), moment.getUTCDate()));
}

/** The Monday 00:00 UTC that starts week 1 of `isoYear` (the week holding 4 January). */
function startOfFirstWeek(isoYear: number): Date {
  const fourthOfJanuary = new Date(Date.UTC(isoYear, 0, 4));
  return new Date(
    fourthOfJanuary.getTime() - daysSinceMonday(fourthOfJanuary) * MILLISECONDS_PER_DAY,
  );
}

/** How many ISO weeks `isoYear` has: 52, or 53. */
function weekCountOf(isoYear: number): number {
  const weekSpan = startOfFirstWeek(isoYear + 1).getTime() - startOfFirstWeek(isoYear).getTime();
  return Math.round(weekSpan / MILLISECONDS_PER_WEEK);
}

function isoWeekText(isoYear: number, weekNumber: number): string {
  return `${String(isoYear)}-W${String(weekNumber).padStart(2, "0")}`;
}

/** The ISO week text of the UTC week holding `moment`, e.g. "2026-W49". */
export function utcIsoWeekOf(moment: Date): string {
  const monday = new Date(
    startOfUtcDay(moment).getTime() - daysSinceMonday(moment) * MILLISECONDS_PER_DAY,
  );
  const thursday = new Date(monday.getTime() + MONDAY_TO_THURSDAY_DAYS * MILLISECONDS_PER_DAY);
  const isoYear = thursday.getUTCFullYear();
  const weekIndex = Math.round(
    (monday.getTime() - startOfFirstWeek(isoYear).getTime()) / MILLISECONDS_PER_WEEK,
  );
  return isoWeekText(isoYear, weekIndex + 1);
}

/** The ISO year and week number of `text`, or null when it is not a week that exists. */
function parsedIsoWeek(text: unknown): { isoYear: number; weekNumber: number } | null {
  if (typeof text !== "string") {
    return null;
  }
  const match = ISO_WEEK_TEXT_PATTERN.exec(text);
  if (match === null) {
    return null;
  }
  const isoYear = Number(match[1]);
  const weekNumber = Number(match[2]);
  return weekNumber >= 1 && weekNumber <= weekCountOf(isoYear) ? { isoYear, weekNumber } : null;
}

/** Whether `text` is a well-formed ISO week text naming a week that exists ("2026-W53" yes). */
export function isIsoWeekText(text: unknown): text is string {
  return parsedIsoWeek(text) !== null;
}

/** The UTC moment `isoWeek` starts: its Monday at 00:00 UTC. Throws for a malformed week. */
export function startOfIsoWeek(isoWeek: string): Date {
  const parsed = parsedIsoWeek(isoWeek);
  if (parsed === null) {
    throw new Error(`not an ISO week: ${isoWeek}`);
  }
  const firstWeekStart = startOfFirstWeek(parsed.isoYear).getTime();
  return new Date(firstWeekStart + (parsed.weekNumber - 1) * MILLISECONDS_PER_WEEK);
}

/** The week `weekOffset` weeks after `isoWeek` (before it when negative). */
function weekShiftedBy(isoWeek: string, weekOffset: number): string {
  return utcIsoWeekOf(
    new Date(startOfIsoWeek(isoWeek).getTime() + weekOffset * MILLISECONDS_PER_WEEK),
  );
}

/** The week before `isoWeek` ("2027-W01" → "2026-W53"). */
export function previousIsoWeek(isoWeek: string): string {
  return weekShiftedBy(isoWeek, -1);
}

/** The week after `isoWeek` ("2026-W53" → "2027-W01"). */
export function nextIsoWeek(isoWeek: string): string {
  return weekShiftedBy(isoWeek, 1);
}

/** How many weeks `laterWeek` is after `earlierWeek` (negative when it is before). */
export function weeksBetween(earlierWeek: string, laterWeek: string): number {
  const startDifference =
    startOfIsoWeek(laterWeek).getTime() - startOfIsoWeek(earlierWeek).getTime();
  return Math.round(startDifference / MILLISECONDS_PER_WEEK);
}
