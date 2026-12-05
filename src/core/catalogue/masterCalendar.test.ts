/** Tests for masterCalendar.ts: UTC weeks from Sunday, frozen and projected weeks. */
import { describe, expect, test } from "vitest";
import {
  addWeeks,
  masterCalendarWeeks,
  masterChallengeSlugForWeek,
  masterWeekStartOf,
} from "./masterCalendar.js";

describe("masterWeekStartOf", () => {
  test.each([
    ["2026-12-06T00:00:00Z", "2026-12-06"], // Sunday at 00:00 UTC starts the week
    ["2026-12-12T23:59:59Z", "2026-12-06"], // the Saturday after is still in it
    ["2026-12-05T23:59:59Z", "2026-11-29"], // the Saturday before is in the week before
    ["2027-01-01T12:00:00Z", "2026-12-27"], // across a new year
  ])("%s is in the week of %s", (momentText, weekStart) => {
    expect(masterWeekStartOf(new Date(momentText))).toBe(weekStart);
  });
});

test("addWeeks steps whole weeks in UTC, forwards and back", () => {
  expect(addWeeks("2026-12-27", 1)).toBe("2027-01-03");
  expect(addWeeks("2026-12-06", -2)).toBe("2026-11-22");
});

const CALENDAR = {
  weekStartToMasterChallengeSlug: {
    "2026-12-06": "first",
    "2026-12-13": null,
    "2026-12-20": "third",
  },
  unshownMasterChallengeSlugs: ["fourth", "fifth"],
};

describe("masterChallengeSlugForWeek", () => {
  test("a frozen week shows its challenge, or none when it was frozen empty", () => {
    expect(masterChallengeSlugForWeek(CALENDAR, "2026-12-06")).toBe("first");
    expect(masterChallengeSlugForWeek(CALENDAR, "2026-12-13")).toBeNull();
  });

  test("weeks after the last frozen one take the unshown challenges in order", () => {
    expect(masterChallengeSlugForWeek(CALENDAR, "2026-12-27")).toBe("fourth");
    expect(masterChallengeSlugForWeek(CALENDAR, "2027-01-03")).toBe("fifth");
    expect(masterChallengeSlugForWeek(CALENDAR, "2027-01-10")).toBeNull();
  });

  test("before the first week, or in a catalogue without Master, there is none", () => {
    expect(masterChallengeSlugForWeek(CALENDAR, "2026-11-29")).toBeNull();
    expect(masterChallengeSlugForWeek({}, "2026-12-06")).toBeNull();
    expect(
      masterChallengeSlugForWeek(
        { weekStartToMasterChallengeSlug: {}, unshownMasterChallengeSlugs: ["waiting"] },
        "2026-12-06",
      ),
    ).toBeNull();
  });
});

describe("masterCalendarWeeks", () => {
  test("lists every week from the first to the one asked, numbered from 1", () => {
    expect(masterCalendarWeeks(CALENDAR, "2026-12-27")).toEqual([
      { weekStart: "2026-12-06", weekNumber: 1, challengeSlug: "first" },
      { weekStart: "2026-12-13", weekNumber: 2, challengeSlug: null },
      { weekStart: "2026-12-20", weekNumber: 3, challengeSlug: "third" },
      { weekStart: "2026-12-27", weekNumber: 4, challengeSlug: "fourth" },
    ]);
  });

  test("is empty before the calendar starts", () => {
    expect(masterCalendarWeeks(CALENDAR, "2026-11-29")).toEqual([]);
    expect(masterCalendarWeeks({}, "2026-12-06")).toEqual([]);
  });
});
