/**
 * Tests for spacingSchedule.ts. Expected levels and dates are worked out by hand from the rules in
 * SPEC §1 "Review" (gaps 1, 3, 7, 14, 30 days; retire after a clean pass at level 4); the reactions
 * and mistake families are those of testSupport/spacedReviewExamples.ts.
 */
import { expect, it } from "vitest";
import { stepOf } from "../../testSupport/progressExamples.js";
import { CLEAN, RETRY, fellFor, inputsOf, runOn } from "../../testSupport/spacedReviewExamples.js";
import {
  type SpacedReviewItem,
  localDatePlusDays,
  mechanismFamilyOf,
  spacedReviewItems,
} from "./spacingSchedule.js";

/** The fields a test checks: [itemKey, spacingLevel, dueDate, retired]. */
function summary(items: readonly SpacedReviewItem[]): [string, number, string, boolean][] {
  return items.map((item) => [item.itemKey, item.spacingLevel, item.dueDate, item.retired]);
}

// mechanism families and dates
it.each([
  [["substitution"], "polar"],
  [["radical", "substitution"], "radical"],
  [["pericyclic", "rearrangement"], "pericyclic"],
  [["radical", "pericyclic"], "radical"],
] as const)("%j is %s", (reactionClasses, expected) => {
  expect(mechanismFamilyOf(reactionClasses)).toBe(expected);
});

it("adds days across a month and a year end", () => {
  expect(localDatePlusDays("2026-12-30", 3)).toBe("2027-01-02");
  expect(localDatePlusDays("2028-02-28", 1)).toBe("2028-02-29"); // a leap year
});

// reaction redos
it("a clean run makes nothing", () => {
  expect(spacedReviewItems(inputsOf([runOn("sn1-first", "2026-12-01", CLEAN)]))).toEqual([]);
});

it.each(["afterRetry", "afterHint", "missed"] as const)(
  "a step %s makes a redo at level 0, due the next day",
  (stepOutcome) => {
    const runs = [runOn("sn1-first", "2026-12-01", [stepOf("firstTry"), stepOf(stepOutcome)])];
    expect(summary(spacedReviewItems(inputsOf(runs)))).toEqual([
      ["reactionRedo:sn1-first", 0, "2026-12-02", false],
    ]);
  },
);

it("a clean run of a due redo moves it up; one not yet due changes nothing", () => {
  const early = [
    runOn("sn1-first", "2026-12-01", RETRY),
    runOn("sn1-first", "2026-12-01", CLEAN), // same day: not due until 12-02
  ];
  expect(summary(spacedReviewItems(inputsOf(early)))[0]?.slice(1, 3)).toEqual([0, "2026-12-02"]);
  const due = [...early, runOn("sn1-first", "2026-12-02", CLEAN)];
  expect(summary(spacedReviewItems(inputsOf(due)))[0]?.slice(1, 3)).toEqual([1, "2026-12-05"]);
});

it("five clean passes on the due days retire it (the module's worked example)", () => {
  const dueDays = ["2026-12-02", "2026-12-05", "2026-12-12", "2026-12-26", "2027-01-25"];
  const runs = [
    runOn("sn1-first", "2026-12-01", RETRY),
    ...dueDays.map((day) => runOn("sn1-first", day, CLEAN)),
  ];
  const items = spacedReviewItems(inputsOf(runs.slice(0, 5)));
  expect(summary(items)).toEqual([["reactionRedo:sn1-first", 4, "2027-01-25", false]]);
  expect(summary(spacedReviewItems(inputsOf(runs)))[0]?.[3]).toBe(true);
});

it("a retired redo that goes wrong again starts over", () => {
  const dueDays = ["2026-12-02", "2026-12-05", "2026-12-12", "2026-12-26", "2027-01-25"];
  const runs = [
    runOn("sn1-first", "2026-12-01", RETRY),
    ...dueDays.map((day) => runOn("sn1-first", day, CLEAN)),
    runOn("sn1-first", "2027-03-01", RETRY),
  ];
  expect(summary(spacedReviewItems(inputsOf(runs)))).toEqual([
    ["reactionRedo:sn1-first", 0, "2027-03-02", false],
  ]);
});

it("a reaction no longer in the catalogue drops its items", () => {
  const runs = [runOn("withdrawn-reaction", "2026-12-01", fellFor("withdrawn-reaction", "lg"))];
  expect(spacedReviewItems(inputsOf(runs))).toEqual([]);
});

it("the learner's local date decides the day, not the time", () => {
  // 23:30 UTC is still 12-01 by utcDateOf; the redo is due 12-02.
  const lateRun = {
    ...runOn("sn1-first", "2026-12-01", RETRY),
    startedAt: "2026-12-01T23:30:00Z",
  };
  expect(summary(spacedReviewItems(inputsOf([lateRun])))[0]?.[2]).toBe("2026-12-02");
});

// mistake retests
it("a fall for a retested family makes a retest in the run's mechanism family", () => {
  const items = spacedReviewItems(
    inputsOf([runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg"))]),
  );
  expect(summary(items)).toEqual([
    ["reactionRedo:sn1-first", 0, "2026-12-02", false],
    ["mistakeRetest:leaving-group/polar", 0, "2026-12-02", false],
  ]);
  expect(items[1]).toMatchObject({
    mistakeFamilySlug: "leaving-group",
    reactionSlug: "sn1-first",
  });
});

it.each([
  { caseName: "a family that is not retested", stepResults: fellFor("side-reaction-only", "side") },
  {
    caseName: "a misconception with no family",
    stepResults: fellFor("side-reaction-only", "unknown-id"),
  },
  { caseName: "a generic rule", stepResults: [stepOf("afterRetry", ["rule:octet"])] },
])("$caseName makes only the reaction redo", ({ stepResults }) => {
  const items = spacedReviewItems(
    inputsOf([runOn("side-reaction-only", "2026-12-01", stepResults)]),
  );
  expect(items.map((item) => item.itemKind)).toEqual(["reactionRedo"]);
});

it("the same family fallen for in a polar and a pericyclic reaction makes two retests", () => {
  const runs = [
    runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg")),
    runOn("diels-alder", "2026-12-01", fellFor("diels-alder", "lg")),
  ];
  const retestKeys = spacedReviewItems(inputsOf(runs))
    .filter((item) => item.itemKind === "mistakeRetest")
    .map((item) => item.itemKey);
  expect(retestKeys).toEqual([
    "mistakeRetest:leaving-group/polar",
    "mistakeRetest:leaving-group/pericyclic",
  ]);
});

it("moves up only in its own Review play; avoiding it in Practice changes nothing", () => {
  const fall = runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg"));
  const practiceAvoided = runOn("sn1-second", "2026-12-02", CLEAN);
  const ownPlay = runOn("sn1-third", "2026-12-02", CLEAN, "spacedReview", "leaving-group");
  const retestOf = (runs: readonly ReturnType<typeof runOn>[]): SpacedReviewItem | undefined =>
    spacedReviewItems(inputsOf(runs)).find((item) => item.itemKind === "mistakeRetest");
  expect(retestOf([fall, practiceAvoided])).toMatchObject({
    spacingLevel: 0,
    dueDate: "2026-12-02",
  });
  expect(retestOf([fall, practiceAvoided, ownPlay])).toMatchObject({
    spacingLevel: 1,
    dueDate: "2026-12-05",
  });
});

it("an own play in another mechanism family does not move it", () => {
  const fall = runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg"));
  const pericyclicPlay = runOn("diels-alder", "2026-12-02", CLEAN, "spacedReview", "leaving-group");
  const retest = spacedReviewItems(inputsOf([fall, pericyclicPlay])).find(
    (item) => item.itemKey === "mistakeRetest:leaving-group/polar",
  );
  expect(retest?.spacingLevel).toBe(0);
});

it("falling for it again in its own play sends it back, made in that reaction", () => {
  const runs = [
    runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg")),
    runOn("sn1-second", "2026-12-02", CLEAN, "spacedReview", "leaving-group"),
    runOn("sn1-third", "2026-12-05", fellFor("sn1-third", "lg"), "spacedReview", "leaving-group"),
  ];
  const retest = spacedReviewItems(inputsOf(runs)).find(
    (item) => item.itemKind === "mistakeRetest",
  );
  expect(retest).toMatchObject({
    spacingLevel: 0,
    dueDate: "2026-12-06",
    reactionSlug: "sn1-third",
    lastMistakeDate: "2026-12-05",
  });
});
