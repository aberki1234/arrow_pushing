/**
 * The owner's Weekly return page (docs/SPEC.md §5, "Weekly return ping"): the server's counters
 * turned into two tables.
 *
 * Terms
 *   ping counter     how many pings arrived with one (isoWeek, playedInPreviousWeek,
 *                    firstPlayedWeek); each device sends at most one ping a week, so a count of
 *                    pings is a count of active devices.
 *   launch week      the earliest week with any ping counted: weeks before it were not measured.
 *   return rate      of the devices active in week W−1, the share also active in week W:
 *                    pings in W with playedInPreviousWeek ÷ pings in W−1.
 *   cohort           the devices whose first played week is the same week.
 *   new device       a device active in its first played week.
 *   arrival          shared_link, other, or not_reported (a site built before the field).
 *   share of new through a shared link   new devices through a shared link ÷ new devices that
 *                    reported their arrival.
 *   new through a shared link per active device   new devices through a shared link ÷ active
 *                    devices (the pipeline's "increase per user").
 *   Wilson interval  the 95% score interval for a proportion (Wilson 1927), which stays inside
 *                    0 to 1 and behaves at small counts, unlike the plain ± 1.96 standard errors.
 *
 * Steps
 *   1. Index the counters by week.
 *   2. Weekly return: one row per week from the launch week to the current week, newest first.
 *   3. Cohort retention: one row per first played week, from the earliest to the current week,
 *      with columns for weeks 0 to COHORT_WEEKS_SHOWN since.
 *
 * Counts that do not fit (more devices returning in W than were counted in W−1, possible when a
 * ping in W−1 never arrived) are kept as counted; the rate's numerator is capped at its
 * denominator so the share never passes 100%.
 */

import { nextIsoWeek, previousIsoWeek, weeksBetween } from "./utcIsoWeeks.js";
import type { DeviceArrival } from "./weeklyReturnPing.js";

/** Below this many devices in its denominator a rate is greyed as "too few to quote". */
export const MINIMUM_DEVICES_TO_QUOTE = 20;

/** The cohort table's last column: weeks 0 to 12 since the first played week. */
export const COHORT_WEEKS_SHOWN = 12;

/** The standard normal quantile for a two-sided 95% interval. */
const NORMAL_QUANTILE_95 = 1.959964;

/** Why a ping was refused: impossible (answered 400) or over the rate limit (429). */
export type PingRefusalKind = "impossible" | "rate_limited";

/** Refused pings in one week of arrival, of one refusal kind. */
export interface WeeklyReturnRefusalCounter {
  readonly isoWeek: string;
  readonly refusalKind: PingRefusalKind;
  readonly refusalCount: number;
}

/** What the server answers the owner's page (GET /api/weekly-return). */
export interface WeeklyReturnCountsAnswer {
  readonly pingCounters: readonly WeeklyReturnPingCounter[];
  readonly refusalCounters: readonly WeeklyReturnRefusalCounter[];
  /** The server's current UTC ISO week, so the page does not depend on the owner's clock. */
  readonly currentIsoWeek: string;
}

export interface WeeklyReturnPingCounter {
  readonly isoWeek: string;
  readonly playedInPreviousWeek: boolean;
  readonly firstPlayedWeek: string;
  readonly pingCount: number;
  /** How the counted devices came to the site (migration 0007). */
  readonly arrival: DeviceArrival;
}

/** A proportion's 95% Wilson interval, both ends as fractions from 0 to 1. */
export interface ProportionInterval {
  readonly lowerBound: number;
  readonly upperBound: number;
}

/** A share of devices, with its interval and whether there are enough devices to quote it. */
export interface DeviceShare {
  readonly numeratorDevices: number;
  readonly denominatorDevices: number;
  /** numerator ÷ denominator, from 0 to 1. */
  readonly shareFraction: number;
  readonly interval: ProportionInterval;
  /** True when denominatorDevices is under MINIMUM_DEVICES_TO_QUOTE. */
  readonly tooFewToQuote: boolean;
}

export interface WeeklyReturnRow {
  readonly isoWeek: string;
  readonly activeDevices: number;
  /** Active devices this week that were also active the week before. */
  readonly returningDevices: number;
  /** null in the launch week (the week before was not measured) or when no device was active. */
  readonly returnRate: DeviceShare | null;
  /** Active devices in their first played week. */
  readonly newDevices: number;
  /** New devices that arrived through a shared link. */
  readonly newThroughSharedLink: number;
  /** Of the new devices that reported their arrival, the share through a shared link. */
  readonly sharedLinkShareOfNew: DeviceShare | null;
  /** Of the active devices, the share new through a shared link; null when none was active. */
  readonly newThroughSharedLinkPerActive: DeviceShare | null;
}

export type CohortCell =
  | { readonly cohortCellKind: "notMeasured" }
  | { readonly cohortCellKind: "notYet" }
  | {
      readonly cohortCellKind: "measured";
      readonly activeDevices: number;
      /** Of the cohort's devices, the share active; null when the cohort's size is unknown. */
      readonly activeShare: DeviceShare | null;
    };

export interface CohortRow {
  readonly firstPlayedWeek: string;
  /** Devices active in their first week; null when that week was before the launch week. */
  readonly cohortDevices: number | null;
  /** Position = weeks since firstPlayedWeek, 0 to COHORT_WEEKS_SHOWN. */
  readonly weeksSinceToCell: readonly CohortCell[];
}

/** The 95% Wilson score interval for `successes` out of `trials` (trials ≥ 1). */
export function wilsonInterval(successes: number, trials: number): ProportionInterval {
  const observedFraction = successes / trials;
  const quantileSquared = NORMAL_QUANTILE_95 * NORMAL_QUANTILE_95;
  const denominator = 1 + quantileSquared / trials;
  const centre = observedFraction + quantileSquared / (2 * trials);
  const halfWidth =
    NORMAL_QUANTILE_95 *
    Math.sqrt(
      (observedFraction * (1 - observedFraction)) / trials +
        quantileSquared / (4 * trials * trials),
    );
  // Rounding can carry an end a hair past 0 or 1; a share never leaves them.
  return {
    lowerBound: Math.max(0, (centre - halfWidth) / denominator),
    upperBound: Math.min(1, (centre + halfWidth) / denominator),
  };
}

/** The share numerator ÷ denominator with its interval (numerator capped at denominator). */
export function deviceShare(numeratorDevices: number, denominatorDevices: number): DeviceShare {
  const cappedNumerator = Math.min(numeratorDevices, denominatorDevices);
  return {
    numeratorDevices: cappedNumerator,
    denominatorDevices,
    shareFraction: cappedNumerator / denominatorDevices,
    interval: wilsonInterval(cappedNumerator, denominatorDevices),
    tooFewToQuote: denominatorDevices < MINIMUM_DEVICES_TO_QUOTE,
  };
}

/** The share, or null when there is no device to take a share of. */
function shareOrNull(
  numeratorDevices: number,
  denominatorDevices: number | null,
): DeviceShare | null {
  return denominatorDevices === null || denominatorDevices === 0
    ? null
    : deviceShare(numeratorDevices, denominatorDevices);
}

/** Sums of ping counts, looked up by week and, optionally, first played week or returning. */
interface PingCountIndex {
  /** Devices active in `isoWeek`. */
  activeIn(isoWeek: string): number;
  /** Devices active in `isoWeek` that were also active the week before. */
  returningIn(isoWeek: string): number;
  /** Devices of the `firstPlayedWeek` cohort active in `isoWeek`. */
  cohortActiveIn(firstPlayedWeek: string, isoWeek: string): number;
  /** Devices new in `isoWeek` (active in their first played week) that came by `arrival`. */
  newIn(isoWeek: string, arrival: DeviceArrival): number;
}

function indexedPingCounts(pingCounters: readonly WeeklyReturnPingCounter[]): PingCountIndex {
  const keyToCount = new Map<string, number>();
  const addCount = (key: string, pingCount: number): void => {
    keyToCount.set(key, (keyToCount.get(key) ?? 0) + pingCount);
  };
  for (const counter of pingCounters) {
    addCount(`active ${counter.isoWeek}`, counter.pingCount);
    addCount(`cohort ${counter.firstPlayedWeek} ${counter.isoWeek}`, counter.pingCount);
    if (counter.playedInPreviousWeek) {
      addCount(`returning ${counter.isoWeek}`, counter.pingCount);
    }
    if (counter.firstPlayedWeek === counter.isoWeek) {
      addCount(`new ${counter.isoWeek} ${counter.arrival}`, counter.pingCount);
    }
  }
  return {
    activeIn: (isoWeek) => keyToCount.get(`active ${isoWeek}`) ?? 0,
    returningIn: (isoWeek) => keyToCount.get(`returning ${isoWeek}`) ?? 0,
    cohortActiveIn: (firstPlayedWeek, isoWeek) =>
      keyToCount.get(`cohort ${firstPlayedWeek} ${isoWeek}`) ?? 0,
    newIn: (isoWeek, arrival) => keyToCount.get(`new ${isoWeek} ${arrival}`) ?? 0,
  };
}

/** The earliest of `isoWeeks` (ISO week texts sort in time order as text). */
function earliestWeek(isoWeeks: readonly string[]): string | null {
  return isoWeeks.length === 0 ? null : ([...isoWeeks].sort()[0] ?? null);
}

/** Every week from `firstWeek` to `lastWeek`, both included, earliest first. */
function weeksFromTo(firstWeek: string, lastWeek: string): string[] {
  const weekCount = weeksBetween(firstWeek, lastWeek) + 1;
  const weeks: string[] = [];
  let week = firstWeek;
  for (let i = 0; i < weekCount; i += 1) {
    weeks.push(week);
    week = nextIsoWeek(week);
  }
  return weeks;
}

/** The weekly return table, newest week first; empty before any ping is counted. */
export function weeklyReturnRows(
  pingCounters: readonly WeeklyReturnPingCounter[],
  currentWeek: string,
): WeeklyReturnRow[] {
  const launchWeek = earliestWeek(pingCounters.map((counter) => counter.isoWeek));
  if (launchWeek === null) {
    return [];
  }
  const pingCounts = indexedPingCounts(pingCounters);
  return weeksFromTo(launchWeek, currentWeek)
    .map((isoWeek) => ({
      isoWeek,
      activeDevices: pingCounts.activeIn(isoWeek),
      returningDevices: pingCounts.returningIn(isoWeek),
      returnRate:
        isoWeek === launchWeek
          ? null
          : shareOrNull(
              pingCounts.returningIn(isoWeek),
              pingCounts.activeIn(previousIsoWeek(isoWeek)),
            ),
      ...newDeviceColumns(pingCounts, isoWeek),
    }))
    .reverse();
}

/** The weekly return row's new-device columns for `isoWeek`. */
function newDeviceColumns(
  pingCounts: PingCountIndex,
  isoWeek: string,
): Pick<
  WeeklyReturnRow,
  "newDevices" | "newThroughSharedLink" | "sharedLinkShareOfNew" | "newThroughSharedLinkPerActive"
> {
  const throughSharedLink = pingCounts.newIn(isoWeek, "shared_link");
  const reportedNew = throughSharedLink + pingCounts.newIn(isoWeek, "other");
  return {
    newDevices: reportedNew + pingCounts.newIn(isoWeek, "not_reported"),
    newThroughSharedLink: throughSharedLink,
    sharedLinkShareOfNew: shareOrNull(throughSharedLink, reportedNew),
    newThroughSharedLinkPerActive: shareOrNull(throughSharedLink, pingCounts.activeIn(isoWeek)),
  };
}

/** One cohort cell: `isoWeek` of the cohort whose size is `cohortDevices`. */
function cohortCell(
  cohortActiveDevices: number,
  cohortDevices: number | null,
  measuredRange: { launchWeek: string; currentWeek: string; isoWeek: string },
): CohortCell {
  const { launchWeek, currentWeek, isoWeek } = measuredRange;
  if (weeksBetween(currentWeek, isoWeek) > 0) {
    return { cohortCellKind: "notYet" };
  }
  if (weeksBetween(launchWeek, isoWeek) < 0) {
    return { cohortCellKind: "notMeasured" };
  }
  return {
    cohortCellKind: "measured",
    activeDevices: cohortActiveDevices,
    activeShare: shareOrNull(cohortActiveDevices, cohortDevices),
  };
}

/** The cohort retention table, earliest cohort first; empty before any ping is counted. */
export function cohortRetentionRows(
  pingCounters: readonly WeeklyReturnPingCounter[],
  currentWeek: string,
): CohortRow[] {
  const launchWeek = earliestWeek(pingCounters.map((counter) => counter.isoWeek));
  const earliestCohort = earliestWeek(pingCounters.map((counter) => counter.firstPlayedWeek));
  if (launchWeek === null || earliestCohort === null) {
    return [];
  }
  const pingCounts = indexedPingCounts(pingCounters);
  return weeksFromTo(earliestCohort, currentWeek).map((firstPlayedWeek) => {
    const cohortDevices =
      weeksBetween(launchWeek, firstPlayedWeek) < 0
        ? null
        : pingCounts.cohortActiveIn(firstPlayedWeek, firstPlayedWeek);
    const cohortWeeks = weeksFromTo(
      firstPlayedWeek,
      weekAfter(firstPlayedWeek, COHORT_WEEKS_SHOWN),
    );
    return {
      firstPlayedWeek,
      cohortDevices,
      weeksSinceToCell: cohortWeeks.map((isoWeek) =>
        cohortCell(pingCounts.cohortActiveIn(firstPlayedWeek, isoWeek), cohortDevices, {
          launchWeek,
          currentWeek,
          isoWeek,
        }),
      ),
    };
  });
}

/** The week `weekCount` weeks after `isoWeek`. */
function weekAfter(isoWeek: string, weekCount: number): string {
  let week = isoWeek;
  for (let i = 0; i < weekCount; i += 1) {
    week = nextIsoWeek(week);
  }
  return week;
}

function wholePercent(fraction: number): string {
  return String(Math.round(fraction * 100));
}

/** "60% (41–77%)": the share and its 95% interval, as whole percentages. */
export function deviceShareText(share: DeviceShare): string {
  const { lowerBound, upperBound } = share.interval;
  return (
    `${wholePercent(share.shareFraction)}% ` +
    `(${wholePercent(lowerBound)}–${wholePercent(upperBound)}%)`
  );
}

/** "0.10 (0.04–0.24)": a share read as devices per device, two decimals, with its interval. */
export function perDeviceText(share: DeviceShare): string {
  const { lowerBound, upperBound } = share.interval;
  return (
    `${share.shareFraction.toFixed(2)} ` + `(${lowerBound.toFixed(2)}–${upperBound.toFixed(2)})`
  );
}

/**
 * The line under the tables: "Refused pings: 3 impossible, 1 rate-limited (this week: 1, 0)."
 */
export function refusalSummaryText(
  refusalCounters: readonly WeeklyReturnRefusalCounter[],
  currentWeek: string,
): string {
  if (refusalCounters.length === 0) {
    return "Refused pings: none.";
  }
  const totalOf = (refusalKind: PingRefusalKind, isoWeek: string | null): number =>
    refusalCounters
      .filter(
        (counter) =>
          counter.refusalKind === refusalKind && (isoWeek === null || counter.isoWeek === isoWeek),
      )
      .reduce((total, counter) => total + counter.refusalCount, 0);
  return (
    `Refused pings: ${String(totalOf("impossible", null))} impossible, ` +
    `${String(totalOf("rate_limited", null))} rate-limited ` +
    `(this week: ${String(totalOf("impossible", currentWeek))}, ` +
    `${String(totalOf("rate_limited", currentWeek))}).`
  );
}
