/**
 * Tests for reviewView.ts. Expected counts, orders and texts are worked out by hand from SPEC §1
 * "Review" and the module docstrings of learner/spacedReview, with the reactions and mistake
 * families of testSupport/spacedReviewExamples.ts.
 */
import { expect, it } from "vitest";
import type { CatalogueMistakeFamily } from "../../../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../../learnerProgress/learnerProgress.js";
import { type ReviewPlay, WHOLE_REVIEW } from "../../spacedReview/reviewSitting.js";
import {
  CLEAN,
  RETRY,
  fellFor,
  inputsOf,
  runOn,
} from "../../../testSupport/spacedReviewExamples.js";
import {
  type ReviewPlayOutcome,
  agoText,
  reviewDueLine,
  reviewPageView,
  reviewPlayOutcome,
} from "./reviewView.js";

const POLAR = { mechanismFamily: "polar", reactionClass: null } as const;

// Fell for leaving-group in sn1-first and diels-alder, slipped in aldol and radical-bromination,
// all on 12-01: due 12-02 are four reaction redos and two mistake retests (polar, pericyclic).
const BUSY_RUNS: readonly RunRecord[] = [
  runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg")),
  runOn("aldol", "2026-12-01", RETRY),
  runOn("diels-alder", "2026-12-01", fellFor("diels-alder", "lg")),
  runOn("radical-bromination", "2026-12-01", RETRY),
];

const FAMILIES: readonly CatalogueMistakeFamily[] = [
  {
    mistakeFamilySlug: "leaving-group",
    name: "A leaving group must be able to leave",
    rule: "Only a weak base leaves.",
    retested: true,
  },
  {
    mistakeFamilySlug: "electron-poor-atom",
    name: "Bond to the electron-poor atom",
    rule: "A nucleophile bonds to an electron-poor atom.",
    retested: true,
  },
];

it("says how long ago a day was", () => {
  expect(agoText("2026-12-03", "2026-12-03")).toBe("today");
  expect(agoText("2026-12-02", "2026-12-03")).toBe("yesterday");
  expect(agoText("2026-11-28", "2026-12-03")).toBe("5 days ago");
});

it("with no mistake yet, the page has nothing to review", () => {
  const view = reviewPageView(
    inputsOf([runOn("sn1-first", "2026-12-01", CLEAN)]),
    "2026-12-01",
    WHOLE_REVIEW,
  );
  expect(view).toMatchObject({ pageState: "nothingYet", dueCount: 0, nextReviewText: null });
});

it("with nothing due today, the learner is caught up and told when the next review is", () => {
  const view = reviewPageView(
    inputsOf([runOn("aldol", "2026-12-01", RETRY)]),
    "2026-12-01",
    WHOLE_REVIEW,
  );
  expect(view).toMatchObject({ pageState: "caughtUp", nextReviewText: "Next review tomorrow." });
});

it("counts what is due, with minutes and the two kinds", () => {
  const view = reviewPageView(inputsOf(BUSY_RUNS), "2026-12-03", WHOLE_REVIEW);
  expect(view).toMatchObject({
    pageState: "due",
    dueCount: 6,
    reactionRedoCount: 4,
    mistakeRetestCount: 2,
    minutes: 9, // 6 × 1.5
  });
});

it("family chips count each family, and add up to Everything", () => {
  const chips = reviewPageView(inputsOf(BUSY_RUNS), "2026-12-03", WHOLE_REVIEW).familyChips;
  expect(chips.map((chip) => [chip.label, chip.dueCount, chip.isChosen])).toEqual([
    ["Everything", 6, true],
    ["Polar", 3, false],
    ["Radical", 1, false],
    ["Pericyclic", 2, false],
  ]);
});

it("with a family chosen, class chips list its classes with something due", () => {
  // Polar: the sn1-first redo and the polar retest (served by sn1-second) are substitution; the
  // aldol redo is carbonyl and addition; nothing is due in elimination.
  const view = reviewPageView(inputsOf(BUSY_RUNS), "2026-12-03", POLAR);
  expect(view.dueCount).toBe(3);
  expect(view.classChips.map((chip) => [chip.label, chip.dueCount, chip.isChosen])).toEqual([
    ["All polar", 3, true],
    ["Addition", 1, false],
    ["Carbonyl", 1, false],
    ["Substitution", 2, false],
  ]);
});

it("the queue shows the sitting's first plays, labelled, and how many more", () => {
  // The sitting: aldol, claisen-shift (retest), diels-alder, sn1-second (retest), …
  const view = reviewPageView(inputsOf(BUSY_RUNS), "2026-12-03", WHOLE_REVIEW);
  expect(view.queueCards.map((card) => [card.entry.reactionSlug, card.label])).toEqual([
    ["aldol", "↺ You got this wrong 2 days ago"],
    ["claisen-shift", "⚑ A past mistake, in a new reaction"],
    ["diels-alder", "↺ You got this wrong 2 days ago"],
    ["sn1-second", "⚑ A past mistake, in a new reaction"],
  ]);
  expect(view.queueCards[1]?.detail).not.toContain("leaving");
  expect(view.moreCount).toBe(2);
});

it("coming up counts today's items with the overdue, then each later day", () => {
  const view = reviewPageView(inputsOf(BUSY_RUNS), "2026-12-03", WHOLE_REVIEW);
  expect(view.comingUpCounts).toEqual([6, 0, 0, 0, 0, 0, 0]);
});

function playOf(reactionSlug: string, retestedMistakeFamily: string | null): ReviewPlay {
  return {
    reactionSlug,
    itemKey:
      retestedMistakeFamily === null
        ? `reactionRedo:${reactionSlug}`
        : `mistakeRetest:${retestedMistakeFamily}/polar`,
    itemKind: retestedMistakeFamily === null ? "reactionRedo" : "mistakeRetest",
    retestedMistakeFamily,
    isRepeat: false,
  };
}

function outcomeAfter(
  earlier: readonly RunRecord[],
  run: RunRecord,
  play: ReviewPlay,
): ReviewPlayOutcome {
  return reviewPlayOutcome(play, run, inputsOf([...earlier, run]), FAMILIES);
}

it("a mistake retest avoided names the mistake and the next check", () => {
  const fall = runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg"));
  const ownPlay = runOn("sn1-second", "2026-12-02", CLEAN, "spacedReview", "leaving-group");
  expect(outcomeAfter([fall], ownPlay, playOf("sn1-second", "leaving-group"))).toEqual({
    testedHeading: "This tested: A leaving group must be able to leave",
    rule: "Only a weak base leaves.",
    verdict: "✓ You avoided it · next check in 3 days",
    alsoMadeLines: [],
  });
});

it("a mistake retest fallen for again comes back tomorrow", () => {
  const fall = runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg"));
  const again = runOn(
    "sn1-second",
    "2026-12-02",
    fellFor("sn1-second", "lg"),
    "spacedReview",
    "leaving-group",
  );
  expect(outcomeAfter([fall], again, playOf("sn1-second", "leaving-group")).verdict).toBe(
    "✕ You fell for it again · back tomorrow",
  );
});

it("a reaction redo done cleanly says when it is next due, and names no mistake", () => {
  const slip = runOn("aldol", "2026-12-01", RETRY);
  const redo = runOn("aldol", "2026-12-02", CLEAN, "spacedReview");
  expect(outcomeAfter([slip], redo, playOf("aldol", null))).toEqual({
    testedHeading: null,
    rule: null,
    verdict: "✓ Clean · next review in 3 days",
    alsoMadeLines: [],
  });
});

it("a reaction redo that goes wrong again comes back tomorrow", () => {
  const slip = runOn("aldol", "2026-12-01", RETRY);
  const again = runOn("aldol", "2026-12-02", RETRY, "spacedReview");
  expect(outcomeAfter([slip], again, playOf("aldol", null)).verdict).toBe("↺ Back tomorrow");
});

it("a reaction redo passed cleanly at the last level is retired", () => {
  const dueDays = ["2026-12-02", "2026-12-05", "2026-12-12", "2026-12-26"];
  const earlier = [
    runOn("aldol", "2026-12-01", RETRY),
    ...dueDays.map((day) => runOn("aldol", day, CLEAN, "spacedReview")),
  ];
  const last = runOn("aldol", "2027-01-25", CLEAN, "spacedReview");
  expect(outcomeAfter(earlier, last, playOf("aldol", null)).verdict).toBe(
    "✓ Retired: you have got this one",
  );
});

it("another mistake made on the way is added to Review and said so", () => {
  const slip = runOn("aldol", "2026-12-01", RETRY);
  const withFall = runOn("aldol", "2026-12-02", fellFor("aldol", "ep"), "spacedReview");
  expect(outcomeAfter([slip], withFall, playOf("aldol", null)).alsoMadeLines).toEqual([
    "Also made: Bond to the electron-poor atom (added to Review)",
  ]);
});

it("Home's line counts the whole review when something is due, and is absent otherwise", () => {
  expect(reviewDueLine(inputsOf(BUSY_RUNS), "2026-12-03")).toBe("6 past mistakes to review");
  expect(reviewDueLine(inputsOf([runOn("aldol", "2026-12-01", RETRY)]), "2026-12-02")).toBe(
    "1 past mistake to review",
  );
  expect(reviewDueLine(inputsOf(BUSY_RUNS), "2026-12-01")).toBeNull();
});
