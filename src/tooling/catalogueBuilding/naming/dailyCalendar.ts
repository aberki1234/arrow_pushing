/**
 * Extend the daily calendar: a list of (date, reaction version ref) whose dates up to tomorrow
 * never change.
 *
 * Rules (docs/schema-design.md §6; decided 2026-11-25, kept dates and order changed by the owner
 * 2026-12-10)
 *   * Every date of the previous calendar up to the build date plus
 *     `DAILY_CALENDAR_DAYS_KEPT_AHEAD` (tomorrow: learners ahead of UTC are already on it) is kept
 *     as it is. Later dates were
 *     never shown to anyone and are dropped.
 *   * Dates are filled from the day after the last kept date (or from the build date for a new
 *     calendar), with no gap, through the build date plus `daysAhead`.
 *   * Least recently played first: reactions not played on a kept date come first, ordered by
 *     the sha256 hex digest of the slug (no random-number generator); then the others, by their
 *     last kept date, oldest first. The order is taken in turn and starts again when it runs out,
 *     so every eligible reaction is played once before any is played again, and the reaction
 *     that ended the kept dates comes last (no reaction two days running unless only one is
 *     eligible). A newly published reaction joins within the next fill.
 *   * Filled dates use the version refs given as eligible (the latest version of each slug).
 * Dates are "YYYY-MM-DD" text, stepped in UTC so no time zone or daylight saving shifts them.
 */
import { createHash } from "node:crypto";
import { CatalogueBuildError } from "./catalogueBuildErrors.js";
import { parseReactionVersionRef } from "./staticFileNaming.js";

export const DAILY_CALENDAR_DAYS_AHEAD = 60;
export const DAILY_CALENDAR_DAYS_KEPT_AHEAD = 1;
const MILLISECONDS_PER_DAY = 86_400_000;

/** "2026-12-31" plus 1 day is "2027-01-01". */
function addDays(dateText: string, days: number): string {
  const moment = Date.parse(`${dateText}T00:00:00Z`) + days * MILLISECONDS_PER_DAY;
  return new Date(moment).toISOString().slice(0, 10);
}

function compareText(first: string, second: string): number {
  if (first === second) {
    return 0;
  }
  return first < second ? -1 : 1;
}

function slugOf(versionRef: string): string {
  return parseReactionVersionRef(versionRef)[0];
}

/** The eligible refs, least recently played on the kept dates first (see the module comment). */
function leastRecentlyPlayedOrder(
  keptDateToRef: ReadonlyMap<string, string>,
  eligibleVersionRefs: readonly string[],
): string[] {
  const slugToLastPlayed = new Map<string, string>();
  for (const [dateText, versionRef] of keptDateToRef) {
    slugToLastPlayed.set(slugOf(versionRef), dateText); // dates come in order
  }
  const orderKey = (versionRef: string): string => {
    const lastPlayed = slugToLastPlayed.get(slugOf(versionRef));
    if (lastPlayed !== undefined) {
      return `1:${lastPlayed}`;
    }
    return `0:${createHash("sha256").update(slugOf(versionRef)).digest("hex")}`;
  };
  return [...eligibleVersionRefs].sort(
    (first, second) =>
      compareText(orderKey(first), orderKey(second)) || compareText(slugOf(first), slugOf(second)),
  );
}

/**
 * The previous calendar (date text to reaction version ref) with its dates up to tomorrow kept
 * and the rest filled, in date order. The previous calendar is not changed. Throws
 * CatalogueBuildError no-eligible-reactions if dates must be filled but nothing is eligible.
 */
export function extendedDailyCalendar(
  previousDateToRef: Readonly<Record<string, string>>,
  eligibleVersionRefs: readonly string[],
  buildDate: string,
  daysAhead: number = DAILY_CALENDAR_DAYS_AHEAD,
): Record<string, string> {
  const lastKeptDate = addDays(buildDate, DAILY_CALENDAR_DAYS_KEPT_AHEAD);
  const dateToRef = new Map(
    Object.entries(previousDateToRef)
      .filter(([dateText]) => dateText <= lastKeptDate)
      .sort(([first], [second]) => compareText(first, second)),
  );
  let lastDate = [...dateToRef.keys()].at(-1) ?? addDays(buildDate, -1);
  const lastDateNeeded = addDays(buildDate, daysAhead);
  if (lastDate >= lastDateNeeded) {
    return Object.fromEntries(dateToRef);
  }
  if (eligibleVersionRefs.length === 0) {
    throw new CatalogueBuildError(
      "no-eligible-reactions",
      `the daily calendar must reach ${lastDateNeeded} but no reaction's latest version is ` +
        "dailyPuzzleEligible",
    );
  }
  const order = leastRecentlyPlayedOrder(dateToRef, eligibleVersionRefs);
  for (let position = 0; lastDate < lastDateNeeded; position += 1) {
    lastDate = addDays(lastDate, 1);
    dateToRef.set(lastDate, order[position % order.length] ?? "");
  }
  return Object.fromEntries(dateToRef);
}
