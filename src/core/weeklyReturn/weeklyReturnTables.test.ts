/**
 * Tests for weeklyReturnTables.ts: the Weekly return page's two tables (docs/SPEC.md §5).
 *
 * Wilson interval reference: Newcombe, R. G. (1998), "Two-sided confidence intervals for the
 * single proportion: comparison of seven methods", Statistics in Medicine 17, 857–872, Table I,
 * method 3 (score interval without continuity correction), printed to 4 decimal places; hence
 * the tolerance of 0.00005 (half a unit in the last printed place).
 */
import { describe, expect, test } from "vitest";
import {
  COHORT_WEEKS_SHOWN,
  type WeeklyReturnPingCounter,
  cohortRetentionRows,
  deviceShare,
  deviceShareText,
  perDeviceText,
  refusalSummaryText,
  weeklyReturnRows,
  wilsonInterval,
} from "./weeklyReturnTables.js";
import type { DeviceArrival } from "./weeklyReturnPing.js";

const PRINTED_PRECISION = 0.00005;

describe("the 95% Wilson interval", () => {
  test.each([
    [81, 263, 0.2553, 0.3662],
    [15, 148, 0.0624, 0.1605],
    [0, 20, 0, 0.1611],
    [1, 29, 0.0061, 0.1718],
  ])("%i of %i is %f to %f (Newcombe 1998, Table I)", (successes, trials, lower, upper) => {
    const interval = wilsonInterval(successes, trials);
    expect(Math.abs(interval.lowerBound - lower)).toBeLessThan(PRINTED_PRECISION);
    expect(Math.abs(interval.upperBound - upper)).toBeLessThan(PRINTED_PRECISION);
  });

  test("all successes mirrors no successes", () => {
    const allOf20 = wilsonInterval(20, 20);
    expect(allOf20.upperBound).toBeCloseTo(1, 10);
    expect(allOf20.lowerBound).toBeCloseTo(1 - 0.1611, 4);
  });
});

describe("a share of devices", () => {
  test("is greyed below 20 devices and quotable from 20", () => {
    expect(deviceShare(5, 19).tooFewToQuote).toBe(true);
    expect(deviceShare(5, 20).tooFewToQuote).toBe(false);
  });

  test("caps its numerator at its denominator, so it never passes 100%", () => {
    const share = deviceShare(25, 20);
    expect(share.numeratorDevices).toBe(20);
    expect(share.shareFraction).toBe(1);
  });

  test("gives the fraction and its interval", () => {
    const share = deviceShare(6, 20);
    expect(share.shareFraction).toBeCloseTo(0.3, 10);
    expect(share.interval.lowerBound).toBeLessThan(0.3);
    expect(share.interval.upperBound).toBeGreaterThan(0.3);
  });
});

function counter(
  isoWeek: string,
  firstPlayedWeek: string,
  playedInPreviousWeek: boolean,
  pingCount: number,
  arrival: DeviceArrival = "not_reported",
): WeeklyReturnPingCounter {
  return { isoWeek, firstPlayedWeek, playedInPreviousWeek, pingCount, arrival };
}

/**
 * Launch in 2026-W50. W50: 30 devices (10 new, 20 from the W48 cohort, of which 12 also played
 * W49). W51: 25 devices (18 returning from W50: 8 of the W50 cohort, 10 of W48; 7 new).
 */
const PING_COUNTERS: readonly WeeklyReturnPingCounter[] = [
  counter("2026-W50", "2026-W50", false, 10),
  counter("2026-W50", "2026-W48", true, 12),
  counter("2026-W50", "2026-W48", false, 8),
  counter("2026-W51", "2026-W50", true, 8),
  counter("2026-W51", "2026-W48", true, 10),
  counter("2026-W51", "2026-W51", false, 7),
];

describe("the weekly return table", () => {
  test("is empty before any ping is counted", () => {
    expect(weeklyReturnRows([], "2026-W50")).toEqual([]);
  });

  test("has one row per week from the launch week to the current week, newest first", () => {
    const rows = weeklyReturnRows(PING_COUNTERS, "2026-W52");
    expect(rows.map((row) => row.isoWeek)).toEqual(["2026-W52", "2026-W51", "2026-W50"]);
  });

  test("the return rate is the returning devices over last week's active devices", () => {
    const [, week51] = weeklyReturnRows(PING_COUNTERS, "2026-W52");
    expect(week51).toMatchObject({ isoWeek: "2026-W51", activeDevices: 25, returningDevices: 18 });
    expect(week51?.returnRate?.denominatorDevices).toBe(30);
    expect(week51?.returnRate?.shareFraction).toBeCloseTo(18 / 30, 10);
  });

  test("the launch week has no rate: the week before it was not measured", () => {
    const rows = weeklyReturnRows(PING_COUNTERS, "2026-W51");
    expect(rows.at(-1)).toMatchObject({ isoWeek: "2026-W50", activeDevices: 30, returnRate: null });
  });

  test("a week with no devices the week before has no rate", () => {
    const [week52] = weeklyReturnRows(PING_COUNTERS, "2026-W52");
    expect(week52).toMatchObject({ activeDevices: 0, returningDevices: 0 });
    expect(week52?.returnRate?.denominatorDevices).toBe(25);
    const afterAnEmptyWeek = weeklyReturnRows(PING_COUNTERS, "2026-W53")[0];
    expect(afterAnEmptyWeek?.returnRate).toBeNull();
  });
});

/**
 * Launch in 2026-W50, 40 devices: 20 new (4 through a shared link, 12 other, 4 from an older site
 * that does not report), 20 of the W48 cohort, 6 of them marked as arrived through a shared link
 * (not new, so not counted as new through one).
 */
const ARRIVAL_COUNTERS: readonly WeeklyReturnPingCounter[] = [
  counter("2026-W50", "2026-W50", false, 4, "shared_link"),
  counter("2026-W50", "2026-W50", false, 12, "other"),
  counter("2026-W50", "2026-W50", false, 4, "not_reported"),
  counter("2026-W50", "2026-W48", true, 6, "shared_link"),
  counter("2026-W50", "2026-W48", false, 14, "other"),
];

describe("the weekly return table's new devices (SPEC §5, shared-link counter)", () => {
  test("new devices are those in their first played week, by arrival", () => {
    const [week50] = weeklyReturnRows(ARRIVAL_COUNTERS, "2026-W50");
    expect(week50).toMatchObject({ activeDevices: 40, newDevices: 20, newThroughSharedLink: 4 });
  });

  test("the share of new devices through a shared link leaves out those not reported", () => {
    const [week50] = weeklyReturnRows(ARRIVAL_COUNTERS, "2026-W50");
    expect(week50?.sharedLinkShareOfNew?.numeratorDevices).toBe(4);
    expect(week50?.sharedLinkShareOfNew?.denominatorDevices).toBe(16);
  });

  test("new devices through a shared link per active device", () => {
    const [week50] = weeklyReturnRows(ARRIVAL_COUNTERS, "2026-W50");
    expect(week50?.newThroughSharedLinkPerActive?.numeratorDevices).toBe(4);
    expect(week50?.newThroughSharedLinkPerActive?.denominatorDevices).toBe(40);
    expect(week50?.newThroughSharedLinkPerActive?.shareFraction).toBeCloseTo(0.1, 10);
  });

  test("no share without new devices that reported, and no rate without active devices", () => {
    const [week51] = weeklyReturnRows(ARRIVAL_COUNTERS, "2026-W51");
    expect(week51).toMatchObject({
      newDevices: 0,
      newThroughSharedLink: 0,
      sharedLinkShareOfNew: null,
      newThroughSharedLinkPerActive: null,
    });
    const onlyUnreported = [counter("2026-W50", "2026-W50", false, 3)];
    expect(weeklyReturnRows(onlyUnreported, "2026-W50")[0]?.sharedLinkShareOfNew).toBeNull();
  });
});

describe("the cohort retention table", () => {
  test("is empty before any ping is counted", () => {
    expect(cohortRetentionRows([], "2026-W50")).toEqual([]);
  });

  test("has one row per week from the earliest first played week to the current week", () => {
    const rows = cohortRetentionRows(PING_COUNTERS, "2026-W51");
    expect(rows.map((row) => row.firstPlayedWeek)).toEqual([
      "2026-W48",
      "2026-W49",
      "2026-W50",
      "2026-W51",
    ]);
    expect(rows.every((row) => row.weeksSinceToCell.length === COHORT_WEEKS_SHOWN + 1)).toBe(true);
  });
});

describe("the cohort retention table's cells", () => {
  test("a cohort from before the launch week: early cells not measured, size unknown", () => {
    const [cohort48] = cohortRetentionRows(PING_COUNTERS, "2026-W51");
    expect(cohort48?.cohortDevices).toBeNull();
    expect(cohort48?.weeksSinceToCell[0]).toEqual({ cohortCellKind: "notMeasured" });
    expect(cohort48?.weeksSinceToCell[1]).toEqual({ cohortCellKind: "notMeasured" });
    expect(cohort48?.weeksSinceToCell[2]).toEqual({
      cohortCellKind: "measured",
      activeDevices: 20,
      activeShare: null,
    });
  });

  test("a cohort from the launch week on: shares of its first-week size", () => {
    const cohort50 = cohortRetentionRows(PING_COUNTERS, "2026-W51")[2];
    expect(cohort50?.cohortDevices).toBe(10);
    const weekOne = cohort50?.weeksSinceToCell[1];
    expect(weekOne).toMatchObject({ cohortCellKind: "measured", activeDevices: 8 });
    if (weekOne?.cohortCellKind === "measured") {
      expect(weekOne.activeShare?.shareFraction).toBeCloseTo(0.8, 10);
      expect(weekOne.activeShare?.tooFewToQuote).toBe(true);
    }
  });

  test("weeks after the current week are not yet", () => {
    const cohort51 = cohortRetentionRows(PING_COUNTERS, "2026-W51")[3];
    expect(cohort51?.weeksSinceToCell[0]).toMatchObject({ activeDevices: 7 });
    expect(cohort51?.weeksSinceToCell[1]).toEqual({ cohortCellKind: "notYet" });
  });

  test("a cohort with no devices has measured cells but no share", () => {
    const cohort49 = cohortRetentionRows(PING_COUNTERS, "2026-W51")[1];
    expect(cohort49?.cohortDevices).toBeNull();
    const cohort52 = cohortRetentionRows(PING_COUNTERS, "2026-W52")[4];
    expect(cohort52?.cohortDevices).toBe(0);
    expect(cohort52?.weeksSinceToCell[0]).toEqual({
      cohortCellKind: "measured",
      activeDevices: 0,
      activeShare: null,
    });
  });
});

describe("a share as text", () => {
  test("whole percentages, the interval after (6 of 20 is 30%, 95% interval 14.5–51.9%)", () => {
    expect(deviceShareText(deviceShare(6, 20))).toBe("30% (15–52%)");
  });

  test("0 and 100 percent", () => {
    expect(deviceShareText(deviceShare(0, 20))).toBe("0% (0–16%)");
    expect(deviceShareText(deviceShare(20, 20))).toBe("100% (84–100%)");
  });
});

describe("the refusals line", () => {
  test("totals each kind over all weeks, and gives this week's", () => {
    expect(
      refusalSummaryText(
        [
          { isoWeek: "2026-W50", refusalKind: "impossible", refusalCount: 2 },
          { isoWeek: "2026-W51", refusalKind: "impossible", refusalCount: 1 },
          { isoWeek: "2026-W51", refusalKind: "rate_limited", refusalCount: 4 },
        ],
        "2026-W51",
      ),
    ).toBe("Refused pings: 3 impossible, 4 rate-limited (this week: 1, 4).");
  });

  test("none refused says so", () => {
    expect(refusalSummaryText([], "2026-W51")).toBe("Refused pings: none.");
  });
});

describe("a share printed per device", () => {
  test("two decimal places, with its interval", () => {
    const share = deviceShare(4, 40);
    const { lowerBound, upperBound } = share.interval;
    expect(perDeviceText(share)).toBe(`0.10 (${lowerBound.toFixed(2)}–${upperBound.toFixed(2)})`);
  });
});
