/**
 * Tests for attemptedWeeks.ts: the device's record of its active weeks and the ping it decides
 * to send (docs/SPEC.md §5, "Weekly return ping"). The expected values are worked by hand from
 * the rules in the module docstring; weeks across the year end use 2026 having 53 ISO weeks.
 */
import { describe, expect, test } from "vitest";
import {
  attemptedWeeksFromHistory,
  mergedAttemptedWeeks,
  pingToSend,
  withCheckInWeek,
  withPingDelivered,
} from "./attemptedWeeks.js";

describe("recording a check", () => {
  test("the first check ever sets the first and last weeks", () => {
    expect(withCheckInWeek({}, "2026-W49")).toEqual({
      firstAttemptedUtcWeek: "2026-W49",
      lastAttemptedUtcWeek: "2026-W49",
    });
  });

  test("another check in the same week changes nothing", () => {
    const recorded = {
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W49",
      attemptedUtcWeekBeforeLast: "2026-W48",
    };
    expect(withCheckInWeek(recorded, "2026-W49")).toEqual(recorded);
  });

  test("the first check of a new week moves the last week to before-last", () => {
    expect(
      withCheckInWeek(
        { firstAttemptedUtcWeek: "2026-W48", lastAttemptedUtcWeek: "2026-W48" },
        "2026-W49",
      ),
    ).toEqual({
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W49",
      attemptedUtcWeekBeforeLast: "2026-W48",
    });
  });

  test("after a gap the before-last week is the last active week, not the week before", () => {
    const afterGap = withCheckInWeek(
      { firstAttemptedUtcWeek: "2026-W48", lastAttemptedUtcWeek: "2026-W49" },
      "2027-W02",
    );
    expect(afterGap.attemptedUtcWeekBeforeLast).toBe("2026-W49");
  });

  test("the pinged week is kept", () => {
    const recorded = {
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W48",
      lastPingedUtcWeek: "2026-W48",
    };
    expect(withCheckInWeek(recorded, "2026-W49").lastPingedUtcWeek).toBe("2026-W48");
  });
});

describe("the ping to send", () => {
  const playedLastWeekAndThis = {
    firstAttemptedUtcWeek: "2026-W48",
    lastAttemptedUtcWeek: "2026-W49",
    attemptedUtcWeekBeforeLast: "2026-W48",
  };

  test("after the first check of a week, for a device that also played the week before", () => {
    expect(pingToSend(playedLastWeekAndThis, "2026-W49", true)).toEqual({
      isoWeek: "2026-W49",
      playedInPreviousWeek: true,
      firstPlayedWeek: "2026-W48",
    });
  });

  test("a device back after a gap did not play in the previous week", () => {
    const backAfterGap = { ...playedLastWeekAndThis, lastAttemptedUtcWeek: "2026-W51" };
    expect(pingToSend(backAfterGap, "2026-W51", true)?.playedInPreviousWeek).toBe(false);
  });

  test("a device's first week: not played before, first played week is this week", () => {
    expect(pingToSend(withCheckInWeek({}, "2026-W49"), "2026-W49", true)).toEqual({
      isoWeek: "2026-W49",
      playedInPreviousWeek: false,
      firstPlayedWeek: "2026-W49",
    });
  });

  test("a retry later in the week still knows the device played the week before", () => {
    const afterSecondCheck = withCheckInWeek(playedLastWeekAndThis, "2026-W49");
    expect(pingToSend(afterSecondCheck, "2026-W49", true)?.playedInPreviousWeek).toBe(true);
  });
});

describe("when no ping is sent", () => {
  const playedLastWeekAndThis = {
    firstAttemptedUtcWeek: "2026-W48",
    lastAttemptedUtcWeek: "2026-W49",
    attemptedUtcWeekBeforeLast: "2026-W48",
  };

  test("nothing once this week's ping was delivered", () => {
    const delivered = withPingDelivered(playedLastWeekAndThis, "2026-W49");
    expect(pingToSend(delivered, "2026-W49", true)).toBeNull();
  });

  test("nothing when sending is not allowed", () => {
    expect(pingToSend(playedLastWeekAndThis, "2026-W49", false)).toBeNull();
  });

  test("nothing before the device's first check this week", () => {
    expect(pingToSend(playedLastWeekAndThis, "2026-W50", true)).toBeNull();
    expect(pingToSend({}, "2026-W50", true)).toBeNull();
  });

  test("delivering records the pinged week", () => {
    expect(withPingDelivered({}, "2026-W49")).toEqual({ lastPingedUtcWeek: "2026-W49" });
  });
});

describe("the record worked out from stored history", () => {
  test("no history gives an empty record", () => {
    expect(attemptedWeeksFromHistory([], [])).toEqual({});
  });

  test("first, last and before-last weeks from run start times and daily dates", () => {
    expect(
      attemptedWeeksFromHistory(
        ["2026-12-02T09:00:00.000Z", "2026-11-25T09:00:00.000Z", "2026-12-03T10:00:00.000Z"],
        ["2026-12-09"],
      ),
    ).toEqual({
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W50",
      attemptedUtcWeekBeforeLast: "2026-W49",
    });
  });

  test("a single active week has no before-last week", () => {
    expect(attemptedWeeksFromHistory(["2026-11-26T09:00:00.000Z"], [])).toEqual({
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W48",
    });
  });

  test("unreadable times are skipped", () => {
    expect(attemptedWeeksFromHistory(["not a time", "2026-11-26T09:00:00.000Z"], [])).toEqual({
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W48",
    });
  });
});

describe("merging on import", () => {
  const thisDevice = {
    firstAttemptedUtcWeek: "2026-W50",
    lastAttemptedUtcWeek: "2026-W51",
    attemptedUtcWeekBeforeLast: "2026-W50",
    lastPingedUtcWeek: "2026-W51",
  };
  const oldDevice = {
    firstAttemptedUtcWeek: "2026-W48",
    lastAttemptedUtcWeek: "2026-W49",
    attemptedUtcWeekBeforeLast: "2026-W48",
    lastPingedUtcWeek: "2026-W49",
  };

  test("the earlier first week, the more recent side's last weeks, the later pinged week", () => {
    expect(mergedAttemptedWeeks(thisDevice, oldDevice)).toEqual({
      ...thisDevice,
      firstAttemptedUtcWeek: "2026-W48",
    });
    expect(mergedAttemptedWeeks(oldDevice, thisDevice)).toEqual({
      ...thisDevice,
      firstAttemptedUtcWeek: "2026-W48",
    });
  });

  test("an imported file played this week already pinged: this device does not ping again", () => {
    const freshDevice = withCheckInWeek({}, "2026-W51");
    const merged = mergedAttemptedWeeks(freshDevice, thisDevice);
    expect(pingToSend(merged, "2026-W51", true)).toBeNull();
  });

  test("either side without a record keeps the other's", () => {
    expect(mergedAttemptedWeeks({}, oldDevice)).toEqual(oldDevice);
    expect(mergedAttemptedWeeks(oldDevice, {})).toEqual(oldDevice);
    expect(mergedAttemptedWeeks({}, {})).toEqual({});
  });
});
