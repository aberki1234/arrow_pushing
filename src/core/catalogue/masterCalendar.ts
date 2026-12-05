/**
 * The Master calendar (docs/schema-design.md §6.3; docs/SPEC.md §1 "Master"): which challenge
 * each week shows. A week starts on Sunday at 00:00 UTC, for every learner.
 *
 * The catalogue holds the frozen weeks (weekStartToMasterChallengeSlug: a week that has started
 * keeps its challenge, or null when none was queued) and the queue's remaining order
 * (unshownMasterChallengeSlugs). A week after the last frozen one shows the unshown challenge in
 * its place: the first unshown one the week after, the second the week after that. So a new week
 * needs no build, and every later challenge can still be reordered.
 *
 * Terms (docs/schema-design.md §0)
 *   Master week   A week from Sunday 00:00 UTC; its weekStart is that Sunday as "YYYY-MM-DD".
 */

/** The parts of a catalogue the calendar reads (absent in catalogues built without Master). */
export interface MasterCalendar {
  readonly weekStartToMasterChallengeSlug?: Readonly<Record<string, string | null>>;
  readonly unshownMasterChallengeSlugs?: readonly string[];
}

/** One week of the calendar, numbered from 1 at its first week. */
export interface MasterCalendarWeek {
  readonly weekStart: string;
  readonly weekNumber: number;
  /** null: no challenge that week. */
  readonly challengeSlug: string | null;
}

const MILLISECONDS_PER_DAY = 86_400_000;
const DAYS_PER_WEEK = 7;

function dayNumber(dateText: string): number {
  return Date.parse(`${dateText}T00:00:00Z`) / MILLISECONDS_PER_DAY;
}

function dateTextOfDay(day: number): string {
  return new Date(day * MILLISECONDS_PER_DAY).toISOString().slice(0, 10);
}

/** The Sunday (UTC) on or before `moment`, as "YYYY-MM-DD". */
export function masterWeekStartOf(moment: Date): string {
  const day = Math.floor(moment.getTime() / MILLISECONDS_PER_DAY);
  return dateTextOfDay(day - moment.getUTCDay());
}

/** "2026-12-06" plus 1 week is "2026-12-13"; weeks may be negative. */
export function addWeeks(weekStart: string, weeks: number): string {
  return dateTextOfDay(dayNumber(weekStart) + weeks * DAYS_PER_WEEK);
}

function weeksBetween(earlierWeekStart: string, laterWeekStart: string): number {
  return Math.round((dayNumber(laterWeekStart) - dayNumber(earlierWeekStart)) / DAYS_PER_WEEK);
}

/** The frozen weeks, oldest first. */
function frozenWeekStarts(calendar: MasterCalendar): string[] {
  return Object.keys(calendar.weekStartToMasterChallengeSlug ?? {}).sort();
}

/** The challenge `weekStart` shows: frozen, or taken from the unshown order; null if none. */
export function masterChallengeSlugForWeek(
  calendar: MasterCalendar,
  weekStart: string,
): string | null {
  const frozen = calendar.weekStartToMasterChallengeSlug ?? {};
  if (Object.hasOwn(frozen, weekStart)) {
    return frozen[weekStart] ?? null;
  }
  const lastFrozen = frozenWeekStarts(calendar).at(-1);
  if (lastFrozen === undefined || weekStart < lastFrozen) {
    return null;
  }
  const weeksAfter = weeksBetween(lastFrozen, weekStart);
  return calendar.unshownMasterChallengeSlugs?.[weeksAfter - 1] ?? null;
}

/** Every week from the calendar's first to `lastWeekStart`, oldest first; [] before it starts. */
export function masterCalendarWeeks(
  calendar: MasterCalendar,
  lastWeekStart: string,
): MasterCalendarWeek[] {
  const firstFrozen = frozenWeekStarts(calendar)[0];
  if (firstFrozen === undefined || lastWeekStart < firstFrozen) {
    return [];
  }
  const weekCount = weeksBetween(firstFrozen, lastWeekStart) + 1;
  return [...Array(weekCount).keys()].map((position) => {
    const weekStart = addWeeks(firstFrozen, position);
    return {
      weekStart,
      weekNumber: position + 1,
      challengeSlug: masterChallengeSlugForWeek(calendar, weekStart),
    };
  });
}
