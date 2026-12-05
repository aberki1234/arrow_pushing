/** Tests for masterCalendarFreezing.ts: freezing the started weeks with what learners saw. */
import { describe, expect, test } from "vitest";
import { frozenMasterCalendar } from "./masterCalendarFreezing.js";

// 2026-12-06, 2026-12-13, 2026-12-20 are Sundays; 2026-12-10 is a Thursday.
describe("a new calendar", () => {
  test("starts in the build date's week with the first ready challenge", () => {
    expect(frozenMasterCalendar({}, ["a", "b", "c"], "2026-12-10")).toEqual({
      weekStartToMasterChallengeSlug: { "2026-12-06": "a" },
      unshownMasterChallengeSlugs: ["b", "c"],
    });
  });

  test("does not start while the queue is empty", () => {
    expect(frozenMasterCalendar({}, [], "2026-12-10")).toEqual({
      weekStartToMasterChallengeSlug: {},
      unshownMasterChallengeSlugs: [],
    });
  });
});

describe("a calendar that has started", () => {
  const previous = {
    weekStartToMasterChallengeSlug: { "2026-12-06": "a" },
    unshownMasterChallengeSlugs: ["b", "c"],
  };

  test("a build in the same week changes no frozen week and takes the queue's new order", () => {
    expect(frozenMasterCalendar(previous, ["a", "c", "b", "d"], "2026-12-12")).toEqual({
      weekStartToMasterChallengeSlug: { "2026-12-06": "a" },
      unshownMasterChallengeSlugs: ["c", "b", "d"],
    });
  });

  test("weeks that started since are frozen with what learners were shown", () => {
    // The queue was reordered since: the weeks keep b and c, as the previous catalogue showed.
    expect(frozenMasterCalendar(previous, ["c", "d", "b", "e"], "2026-12-22")).toEqual({
      weekStartToMasterChallengeSlug: { "2026-12-06": "a", "2026-12-13": "b", "2026-12-20": "c" },
      unshownMasterChallengeSlugs: ["d", "e"],
    });
  });

  test("a past week shown nothing stays empty; the current week takes the queue", () => {
    const ranOut = { weekStartToMasterChallengeSlug: { "2026-12-06": "a" } };
    expect(frozenMasterCalendar(ranOut, ["d", "e"], "2026-12-21")).toEqual({
      weekStartToMasterChallengeSlug: { "2026-12-06": "a", "2026-12-13": null, "2026-12-20": "d" },
      unshownMasterChallengeSlugs: ["e"],
    });
  });

  test("with nothing queued, the current week is frozen empty too", () => {
    const ranOut = { weekStartToMasterChallengeSlug: { "2026-12-06": "a" } };
    expect(frozenMasterCalendar(ranOut, [], "2026-12-14")).toEqual({
      weekStartToMasterChallengeSlug: { "2026-12-06": "a", "2026-12-13": null },
      unshownMasterChallengeSlugs: [],
    });
  });

  test("a challenge already shown is not queued again", () => {
    expect(frozenMasterCalendar(previous, ["a", "b"], "2026-12-15")).toEqual({
      weekStartToMasterChallengeSlug: { "2026-12-06": "a", "2026-12-13": "b" },
      unshownMasterChallengeSlugs: [],
    });
  });
});
