/**
 * The device's record of its active weeks, kept in learner progress, and the weekly return ping
 * it decides to send from that record (docs/SPEC.md §5, "Weekly return ping").
 *
 * Terms
 *   active week     a UTC ISO week in which the device made at least one check in any run,
 *                   finished or not (runs are recorded only when finished, so the record is kept
 *                   here, updated on each check).
 *   attempted weeks the four optional week fields below, with arrivedThroughSharedLink: the
 *                   progress fields the ping is worked out from.
 *   shared-link arrival  the device opened a shared link (the Share button's) before its first
 *                   check (SPEC §5, shared-link counter). Marked then and never unmarked; a link
 *                   opened after the first check changes nothing.
 *
 * Why four fields: the first check of week W moves lastAttemptedUtcWeek to W at once, but the
 * ping for W may fail and be retried later that week. attemptedUtcWeekBeforeLast keeps the week
 * before, so a retry still knows whether the device played in W−1.
 *
 * Worked example: last attempted 2026-W48, first check in 2026-W49 →
 *   lastAttemptedUtcWeek 2026-W49, attemptedUtcWeekBeforeLast 2026-W48,
 *   ping {isoWeek 2026-W49, playedInPreviousWeek true, firstPlayedWeek <firstAttemptedUtcWeek>}.
 */
import { previousIsoWeek, utcIsoWeekOf } from "../../core/weeklyReturn/utcIsoWeeks.js";
import type { WeeklyReturnPing } from "../../core/weeklyReturn/weeklyReturnPing.js";

export interface AttemptedWeeks {
  /** The UTC ISO week of the device's first check: its cohort. */
  readonly firstAttemptedUtcWeek?: string;
  /** The latest UTC ISO week with a check. */
  readonly lastAttemptedUtcWeek?: string;
  /** The active week before lastAttemptedUtcWeek, if there was one. */
  readonly attemptedUtcWeekBeforeLast?: string;
  /** The last week a ping was delivered (the server answered with success). */
  readonly lastPingedUtcWeek?: string;
  /** True when the device opened a shared link before its first check; absent otherwise. */
  readonly arrivedThroughSharedLink?: boolean;
}

/** The record after a shared link was opened: marked only while there is no check yet. */
export function withSharedLinkOpened(attemptedWeeks: AttemptedWeeks): AttemptedWeeks {
  return attemptedWeeks.firstAttemptedUtcWeek === undefined
    ? { ...attemptedWeeks, arrivedThroughSharedLink: true }
    : attemptedWeeks;
}

/** The record after a check made in `checkWeek`; unchanged when that week is already recorded. */
export function withCheckInWeek(attemptedWeeks: AttemptedWeeks, checkWeek: string): AttemptedWeeks {
  const { lastAttemptedUtcWeek } = attemptedWeeks;
  if (lastAttemptedUtcWeek === checkWeek) {
    return attemptedWeeks;
  }
  return {
    ...attemptedWeeks,
    firstAttemptedUtcWeek: attemptedWeeks.firstAttemptedUtcWeek ?? checkWeek,
    lastAttemptedUtcWeek: checkWeek,
    ...(lastAttemptedUtcWeek === undefined
      ? {}
      : { attemptedUtcWeekBeforeLast: lastAttemptedUtcWeek }),
  };
}

/**
 * The record worked out from the history progress already holds, for a device that played before
 * the record existed. `runStartTimes`: ISO times of the stored runs; `dailyLocalDates`: the dates
 * ("2026-11-28") of the daily results, read as UTC days. Unreadable times are skipped; no history
 * gives an empty record.
 */
export function attemptedWeeksFromHistory(
  runStartTimes: readonly string[],
  dailyLocalDates: readonly string[],
): AttemptedWeeks {
  const moments = [
    ...runStartTimes.map((startTime) => new Date(startTime)),
    ...dailyLocalDates.map((localDate) => new Date(`${localDate}T00:00:00Z`)),
  ].filter((moment) => !Number.isNaN(moment.getTime()));
  // ISO week texts sort in time order as text.
  const activeWeeks = [...new Set(moments.map(utcIsoWeekOf))].sort();
  const firstWeek = activeWeeks[0];
  const lastWeek = activeWeeks.at(-1);
  const weekBeforeLast = activeWeeks.at(-2);
  if (firstWeek === undefined || lastWeek === undefined) {
    return {};
  }
  return {
    firstAttemptedUtcWeek: firstWeek,
    lastAttemptedUtcWeek: lastWeek,
    ...(weekBeforeLast === undefined ? {} : { attemptedUtcWeekBeforeLast: weekBeforeLast }),
  };
}

/** The earlier (or later) of two optional weeks; undefined only when both are. */
function earlierOrLaterWeek(
  oneWeek: string | undefined,
  otherWeek: string | undefined,
  pick: "earlier" | "later",
): string | undefined {
  if (oneWeek === undefined || otherWeek === undefined) {
    return oneWeek ?? otherWeek;
  }
  const oneIsEarlier = oneWeek <= otherWeek;
  return (pick === "earlier") === oneIsEarlier ? oneWeek : otherWeek;
}

/** The record without its undefined fields, so it equals one that never had them. */
function withoutUndefinedFields(
  attemptedWeeks: Readonly<Record<keyof AttemptedWeeks, string | boolean | undefined>>,
): AttemptedWeeks {
  return Object.fromEntries(
    Object.entries(attemptedWeeks).filter(([, fieldValue]) => fieldValue !== undefined),
  );
}

/**
 * The merged shared-link mark: that of the side whose first week is the merged first week (the
 * device the learner started on); either side's when both started the same week or neither has.
 */
function mergedSharedLinkMark(
  sides: readonly AttemptedWeeks[],
  firstWeek: string | undefined,
): true | undefined {
  const startingSides = sides.filter((side) => side.firstAttemptedUtcWeek === firstWeek);
  return startingSides.some((side) => side.arrivedThroughSharedLink === true) ? true : undefined;
}

/**
 * The record after importing a progress file, treated as the same learner: the earlier first
 * week; the last and before-last weeks of whichever side played more recently; the later pinged
 * week (so moving devices is not counted twice in one week); the shared-link mark of the side
 * with the earlier first week.
 */
export function mergedAttemptedWeeks(
  currentWeeks: AttemptedWeeks,
  importedWeeks: AttemptedWeeks,
): AttemptedWeeks {
  const latestWeek = earlierOrLaterWeek(
    currentWeeks.lastAttemptedUtcWeek,
    importedWeeks.lastAttemptedUtcWeek,
    "later",
  );
  const moreRecentSide =
    importedWeeks.lastAttemptedUtcWeek === latestWeek &&
    currentWeeks.lastAttemptedUtcWeek !== latestWeek
      ? importedWeeks
      : currentWeeks;
  const firstWeek = earlierOrLaterWeek(
    currentWeeks.firstAttemptedUtcWeek,
    importedWeeks.firstAttemptedUtcWeek,
    "earlier",
  );
  return withoutUndefinedFields({
    firstAttemptedUtcWeek: firstWeek,
    lastAttemptedUtcWeek: moreRecentSide.lastAttemptedUtcWeek,
    attemptedUtcWeekBeforeLast: moreRecentSide.attemptedUtcWeekBeforeLast,
    lastPingedUtcWeek: earlierOrLaterWeek(
      currentWeeks.lastPingedUtcWeek,
      importedWeeks.lastPingedUtcWeek,
      "later",
    ),
    arrivedThroughSharedLink: mergedSharedLinkMark([currentWeeks, importedWeeks], firstWeek),
  });
}

/**
 * The ping to send in `currentWeek`, or null: when sending is not allowed (toggle off, or no
 * address to send to), when the device has no check this week yet, or when this week's ping was
 * already delivered.
 */
export function pingToSend(
  attemptedWeeks: AttemptedWeeks,
  currentWeek: string,
  sendingAllowed: boolean,
): WeeklyReturnPing | null {
  const { firstAttemptedUtcWeek, lastAttemptedUtcWeek, lastPingedUtcWeek } = attemptedWeeks;
  const pingDue =
    sendingAllowed && lastAttemptedUtcWeek === currentWeek && lastPingedUtcWeek !== currentWeek;
  if (!pingDue || firstAttemptedUtcWeek === undefined) {
    return null;
  }
  return {
    isoWeek: currentWeek,
    playedInPreviousWeek:
      attemptedWeeks.attemptedUtcWeekBeforeLast === previousIsoWeek(currentWeek),
    firstPlayedWeek: firstAttemptedUtcWeek,
    arrivedThroughSharedLink: attemptedWeeks.arrivedThroughSharedLink === true,
  };
}

/** The record after the ping for `pingedWeek` was delivered. */
export function withPingDelivered(
  attemptedWeeks: AttemptedWeeks,
  pingedWeek: string,
): AttemptedWeeks {
  return { ...attemptedWeeks, lastPingedUtcWeek: pingedWeek };
}
