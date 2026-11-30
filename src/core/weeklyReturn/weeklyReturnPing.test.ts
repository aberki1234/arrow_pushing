/**
 * Tests for weeklyReturnPing.ts: the server's check that a ping could come from an honest device
 * (docs/SPEC.md §5, "Weekly return ping"). Weeks: 2026-W49 runs from Monday 2026-11-30 to Sunday
 * 2026-12-06 (UTC).
 */
import { describe, expect, test } from "vitest";
import { arrivalOf, checkWeeklyReturnPing } from "./weeklyReturnPing.js";

const WEDNESDAY_OF_W49 = new Date("2026-12-02T12:00:00Z");

const validPing = { isoWeek: "2026-W49", playedInPreviousWeek: true, firstPlayedWeek: "2026-W48" };

function verdictOf(body: unknown, receivedAt: Date = WEDNESDAY_OF_W49): string {
  return checkWeeklyReturnPing(body, receivedAt).pingVerdict;
}

describe("accepted pings", () => {
  test("a ping for the current week from a device first seen the week before", () => {
    expect(checkWeeklyReturnPing(validPing, WEDNESDAY_OF_W49)).toEqual({
      pingVerdict: "accepted",
      ping: validPing,
    });
  });

  test("a device's first week: first played week is the ping's week, not played before", () => {
    expect(
      verdictOf({ isoWeek: "2026-W49", playedInPreviousWeek: false, firstPlayedWeek: "2026-W49" }),
    ).toBe("accepted");
  });

  test("the previous week is accepted on Monday before 01:00 UTC (a clock running behind)", () => {
    const mondayJustAfterMidnight = new Date("2026-12-07T00:59:59Z");
    expect(verdictOf(validPing, mondayJustAfterMidnight)).toBe("accepted");
  });

  test("the earliest first played week, 2026-W48, is accepted", () => {
    expect(
      verdictOf({ isoWeek: "2026-W49", playedInPreviousWeek: false, firstPlayedWeek: "2026-W48" }),
    ).toBe("accepted");
  });
});

describe("the shared-link arrival (SPEC §5, shared-link counter)", () => {
  test("a ping saying whether the device arrived through a shared link is accepted as sent", () => {
    for (const arrivedThroughSharedLink of [true, false]) {
      const ping = { ...validPing, arrivedThroughSharedLink };
      expect(checkWeeklyReturnPing(ping, WEDNESDAY_OF_W49)).toEqual({
        pingVerdict: "accepted",
        ping,
      });
    }
  });

  test("a ping from a site built before the field (three fields) is still accepted", () => {
    expect(verdictOf(validPing)).toBe("accepted");
  });

  test("the arrival counted: shared link, other, or not reported by an older site", () => {
    expect(arrivalOf({ ...validPing, arrivedThroughSharedLink: true })).toBe("shared_link");
    expect(arrivalOf({ ...validPing, arrivedThroughSharedLink: false })).toBe("other");
    expect(arrivalOf(validPing)).toBe("not_reported");
  });
});

describe("pings refused as impossible", () => {
  test("the previous week from 01:00 UTC on Monday on", () => {
    expect(verdictOf(validPing, new Date("2026-12-07T01:00:00Z"))).toBe("impossible");
  });

  test("a week that has not started yet", () => {
    expect(verdictOf({ ...validPing, isoWeek: "2026-W50" })).toBe("impossible");
  });

  test("a week long past", () => {
    expect(verdictOf({ ...validPing, isoWeek: "2026-W47", firstPlayedWeek: "2026-W47" })).toBe(
      "impossible",
    );
  });

  test("a first played week after the ping's week", () => {
    expect(
      verdictOf({ isoWeek: "2026-W49", playedInPreviousWeek: false, firstPlayedWeek: "2026-W50" }),
    ).toBe("impossible");
  });

  test("a first played week before the site went live (2026-W48)", () => {
    expect(verdictOf({ ...validPing, firstPlayedWeek: "2026-W47" })).toBe("impossible");
  });

  test("played in the previous week in the device's first week", () => {
    expect(
      verdictOf({ isoWeek: "2026-W49", playedInPreviousWeek: true, firstPlayedWeek: "2026-W49" }),
    ).toBe("impossible");
  });
});

describe("pings refused for their shape", () => {
  test("an extra field, even a harmless one", () => {
    expect(verdictOf({ ...validPing, deviceId: "abc" })).toBe("impossible");
  });

  test.each([
    ["isoWeek missing", { playedInPreviousWeek: true, firstPlayedWeek: "2026-W48" }],
    ["a malformed week", { ...validPing, isoWeek: "2026-49" }],
    ["playedInPreviousWeek not a boolean", { ...validPing, playedInPreviousWeek: "true" }],
    ["firstPlayedWeek a number", { ...validPing, firstPlayedWeek: 202648 }],
  ])("%s", (caseDescription, body) => {
    expect(verdictOf(body), caseDescription).toBe("impossible");
  });

  test.each([null, "text", 7, [validPing]])("a body that is not an object (%s)", (body) => {
    expect(verdictOf(body)).toBe("impossible");
  });

  test("arrivedThroughSharedLink not a boolean", () => {
    expect(verdictOf({ ...validPing, arrivedThroughSharedLink: "yes" })).toBe("impossible");
  });

  test("a refusal says why, for the server's log of the request", () => {
    const outcome = checkWeeklyReturnPing({ ...validPing, extra: 1 }, WEDNESDAY_OF_W49);
    expect(outcome).toMatchObject({ pingVerdict: "impossible" });
    expect(outcome.pingVerdict === "impossible" && outcome.impossibilityReason).toMatch(/field/);
  });
});
