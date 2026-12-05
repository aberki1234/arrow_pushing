/** Tests for masterWeeks.ts: step progress, the week's score, the strip and the weekly streak. */
import { describe, expect, test } from "vitest";
import type { CatalogueMasterChallenge } from "../../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../learnerProgress/learnerProgress.js";
import type { StepResult } from "../stepSession/stepSession.js";
import {
  masterNewLabelShown,
  masterStepRefOf,
  masterStreak,
  masterStrip,
  masterWeekDatesText,
  masterWeekOpeningText,
  masterWeekProgress,
} from "./masterWeeks.js";

const CHALLENGE: CatalogueMasterChallenge = {
  challengeSlug: "route",
  title: "A route",
  goal: "Two steps.",
  steps: [{ reactionSlug: "first-reaction" }, { reactionSlug: "second-reaction" }],
  debrief: "Done.",
};

function stepResult(attemptCount: number): StepResult {
  return {
    stepKey: "a->b",
    stepOutcome: attemptCount > 3 ? "missed" : attemptCount === 1 ? "firstTry" : "afterRetry",
    attemptCount: Math.min(attemptCount, 3),
    hintsUsed: 0,
    feedbackIdsShown: [],
  };
}

function masterRun(
  masterStepRef: string,
  startedAt: string,
  attemptCounts: readonly number[] = [1],
): RunRecord {
  return {
    reactionVersionRef: "first-reaction@1",
    mode: "master",
    startedAt,
    stepResults: attemptCounts.map(stepResult),
    masterStepRef,
  };
}

test("a step's ref is its week and number", () => {
  expect(masterStepRefOf("2026-12-06", 2)).toBe("2026-12-06/2");
});

describe("masterWeekProgress", () => {
  test("before any run the first step is open and the rest locked", () => {
    const progress = masterWeekProgress(CHALLENGE, "2026-12-06", []);
    expect(progress.steps.map((step) => step.status)).toEqual(["open", "locked"]);
    expect(progress).toMatchObject({ nextStepNumber: 1, finished: false, points: 0 });
  });

  test("a step's first finished run is its score; other weeks' and modes' runs don't count", () => {
    const runs = [
      masterRun("2026-12-06/1", "2026-12-07T10:00:00Z", [2, 1]), // 2 + 3 points of 6
      masterRun("2026-12-06/1", "2026-12-07T11:00:00Z", [1, 1]), // a replay: not counted
      masterRun("2026-11-29/2", "2026-12-07T11:00:00Z"),
      { ...masterRun("2026-12-06/2", "2026-12-07T12:00:00Z"), mode: "practice" as const },
    ];
    const progress = masterWeekProgress(CHALLENGE, "2026-12-06", runs);
    expect(progress.steps.map((step) => step.status)).toEqual(["done", "open"]);
    expect(progress.steps[0]?.run?.startedAt).toBe("2026-12-07T10:00:00Z");
    expect(progress).toMatchObject({ nextStepNumber: 2, points: 5, maximumPoints: 6 });
    // The Archive shows the best run of each step (SPEC §1 "Master"): the replay's 6 of 6.
    expect(progress).toMatchObject({ bestPoints: 6, bestMaximumPoints: 6 });
  });

  test("every step done finishes the week, in it or later", () => {
    const inWeek = [
      masterRun("2026-12-06/1", "2026-12-07T10:00:00Z"),
      masterRun("2026-12-06/2", "2026-12-12T23:59:00Z"),
    ];
    expect(masterWeekProgress(CHALLENGE, "2026-12-06", inWeek)).toMatchObject({
      nextStepNumber: null,
      finished: true,
      finishedInWeek: true,
    });
    const later = [inWeek[0] as RunRecord, masterRun("2026-12-06/2", "2026-12-13T00:00:00Z")];
    expect(masterWeekProgress(CHALLENGE, "2026-12-06", later)).toMatchObject({
      finished: true,
      finishedInWeek: false,
    });
  });
});

const ONE_STEP: CatalogueMasterChallenge = {
  ...CHALLENGE,
  challengeSlug: "one",
  steps: [{ reactionSlug: "x" }],
};
const CATALOGUE = {
  masterChallenges: [ONE_STEP],
  weekStartToMasterChallengeSlug: {
    "2026-11-15": "one",
    "2026-11-22": "one",
    "2026-11-29": null,
    "2026-12-06": "one",
  },
  unshownMasterChallengeSlugs: [],
};

function finishedIn(weekStart: string, startedAt: string): RunRecord {
  return masterRun(`${weekStart}/1`, startedAt);
}

const RUNS = [
  finishedIn("2026-11-15", "2026-11-30T09:00:00Z"), // finished from the Archive, later
  finishedIn("2026-11-22", "2026-11-23T09:00:00Z"),
  finishedIn("2026-12-06", "2026-12-08T09:00:00Z"),
];

describe("masterStrip", () => {
  test("the strip gives each week's status, ending this week", () => {
    const strip = masterStrip(CATALOGUE, RUNS, "2026-12-13");
    expect(strip.map((week) => [week.weekStart, week.weekNumber, week.status])).toEqual([
      ["2026-11-15", 1, "finishedLater"],
      ["2026-11-22", 2, "finishedInWeek"],
      ["2026-11-29", 3, "noChallenge"],
      ["2026-12-06", 4, "finishedInWeek"],
      ["2026-12-13", 5, "noChallenge"],
    ]);
    expect(strip.map((week) => week.isCurrent)).toEqual([false, false, false, false, true]);
    expect(strip.map((week) => week.challengeTitle)).toEqual([
      "A route",
      "A route",
      null,
      "A route",
      null,
    ]);
  });

  test("the strip keeps the last 12 weeks", () => {
    const strip = masterStrip(CATALOGUE, [], "2027-03-07");
    expect(strip).toHaveLength(12);
    expect(strip.at(-1)).toMatchObject({
      weekStart: "2027-03-07",
      weekNumber: 17,
      isCurrent: true,
    });
  });
});

describe("masterStreak", () => {
  test("the streak skips weeks without a challenge and stops at one finished late", () => {
    expect(masterStreak(CATALOGUE, RUNS, "2026-12-06")).toBe(2);
  });

  test("while this week is unfinished the streak runs to last week; a missed week ends it", () => {
    expect(masterStreak(CATALOGUE, RUNS.slice(0, 2), "2026-12-06")).toBe(1);
    expect(masterStreak(CATALOGUE, RUNS.slice(0, 1), "2026-12-06")).toBe(0);
    expect(masterStreak({}, [], "2026-12-06")).toBe(0);
  });
});

test.each([
  ["2026-12-06", "6–12 Dec"],
  ["2026-11-29", "29 Nov – 5 Dec"],
  ["2026-12-27", "27 Dec – 2 Jan"],
])("the week of %s is %s", (weekStart, text) => {
  expect(masterWeekDatesText(weekStart)).toBe(text);
});

test("a week opens on its Sunday", () => {
  expect(masterWeekOpeningText("2026-12-13")).toBe("Sunday 13 Dec");
});

describe("masterNewLabelShown", () => {
  const calendar = {
    weekStartToMasterChallengeSlug: { "2026-11-22": null, "2026-11-29": "first" },
    unshownMasterChallengeSlugs: [],
  };
  const returning = { runs: [{ startedAt: "2026-11-01T10:00:00Z" }] };
  test("a returning learner sees it for four weeks from Master's first challenge", () => {
    expect(masterNewLabelShown(calendar, returning, new Date("2026-11-29T00:00:00Z"))).toBe(true);
    expect(masterNewLabelShown(calendar, returning, new Date("2026-12-26T23:59:00Z"))).toBe(true);
    expect(masterNewLabelShown(calendar, returning, new Date("2026-12-27T00:00:00Z"))).toBe(false);
  });

  test("not before Master opens, not for a first visit, not once Master was opened", () => {
    const moment = new Date("2026-12-01T10:00:00Z");
    expect(masterNewLabelShown(calendar, returning, new Date("2026-11-28T10:00:00Z"))).toBe(false);
    expect(masterNewLabelShown({}, returning, moment)).toBe(false);
    expect(masterNewLabelShown(calendar, { runs: [] }, moment)).toBe(false);
    expect(masterNewLabelShown(calendar, { ...returning, masterOpened: true }, moment)).toBe(false);
  });
});
