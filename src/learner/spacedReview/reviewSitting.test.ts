/**
 * Tests for reviewSitting.ts. Expected plays are worked out by hand from the steps in its module
 * docstring, with the catalogue and mistake families of testSupport/spacedReviewExamples.ts
 * (difficulty tiers there: sn1-first 1, sn1-second 2, sn1-third 3, diels-alder 1).
 */
import { expect, it } from "vitest";
import type { RunRecord } from "../learnerProgress/learnerProgress.js";
import {
  CLEAN,
  RETRY,
  SPACED_REVIEW_SLUGS,
  fellFor,
  inputsOf,
  runOn,
} from "../../testSupport/spacedReviewExamples.js";
import { type SpacedReviewItem, spacedReviewItems } from "./spacingSchedule.js";
import {
  type ReviewPlay,
  type SittingInputs,
  type StackFilter,
  SITTING_PLAY_COUNT,
  WHOLE_REVIEW,
  dueCountIn,
  dueItems,
  playsAfterRun,
  sittingPlays,
} from "./reviewSitting.js";

function sittingInputsOf(
  runs: readonly RunRecord[],
  today: string,
  stackFilter: StackFilter = WHOLE_REVIEW,
): SittingInputs {
  const scheduleInputs = inputsOf(runs);
  return { scheduleInputs, items: spacedReviewItems(scheduleInputs), today, stackFilter };
}

function slugsAndKinds(plays: readonly ReviewPlay[]): [string, string][] {
  return plays.map((play) => [play.reactionSlug, play.itemKind]);
}

// due items
it("leaves out retired and future items and puts the most overdue first", () => {
  const item = (itemKey: string, dueDate: string, retired = false): SpacedReviewItem => ({
    itemKind: "reactionRedo",
    itemKey,
    reactionSlug: itemKey,
    mistakeFamilySlug: null,
    mechanismFamily: "polar",
    spacingLevel: 0,
    dueDate,
    retired,
    lastMistakeDate: "2026-12-01",
  });
  const items = [
    item("due-today", "2026-12-10"),
    item("future", "2026-12-11"),
    item("retired", "2026-12-01", true),
    item("overdue", "2026-12-05"),
  ];
  expect(dueItems(items, "2026-12-10").map((due) => due.itemKey)).toEqual(["overdue", "due-today"]);
});

// building a sitting
it("serves a mistake retest through a reaction never played, not the one it was made in", () => {
  // Fell in sn1-first (tier 1) on 12-01; sn1-second was played on 11-20, sn1-third never.
  const runs = [
    runOn("sn1-second", "2026-11-20", CLEAN),
    runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg")),
  ];
  expect(slugsAndKinds(sittingPlays(sittingInputsOf(runs, "2026-12-02")))).toEqual([
    ["sn1-first", "reactionRedo"],
    ["sn1-third", "mistakeRetest"],
  ]);
});

it("among reactions never played, prefers the closest difficulty tier", () => {
  // Fell in sn1-third (tier 3): sn1-second (tier 2) is closer than sn1-first (tier 1).
  const runs = [runOn("sn1-third", "2026-12-01", fellFor("sn1-third", "lg"))];
  const retest = sittingPlays(sittingInputsOf(runs, "2026-12-02")).find(
    (play) => play.itemKind === "mistakeRetest",
  );
  expect(retest).toMatchObject({
    reactionSlug: "sn1-second",
    retestedMistakeFamily: "leaving-group",
  });
});

it("once all were played, and tiers are as close, uses the one played longest ago", () => {
  // Fell in sn1-second (tier 2): sn1-first (tier 1) and sn1-third (tier 3) are equally close.
  const runs = [
    runOn("sn1-third", "2026-11-25", CLEAN),
    runOn("sn1-first", "2026-11-28", CLEAN),
    runOn("sn1-second", "2026-12-01", fellFor("sn1-second", "lg")),
  ];
  const retest = sittingPlays(sittingInputsOf(runs, "2026-12-02")).find(
    (play) => play.itemKind === "mistakeRetest",
  );
  expect(retest?.reactionSlug).toBe("sn1-third");
});

it("serves a pericyclic retest only through a pericyclic reaction", () => {
  const runs = [runOn("diels-alder", "2026-12-01", fellFor("diels-alder", "lg"))];
  const retest = sittingPlays(sittingInputsOf(runs, "2026-12-02")).find(
    (play) => play.itemKind === "mistakeRetest",
  );
  expect(retest?.reactionSlug).toBe("claisen-shift");
});

it("alternates the two kinds, redos and retests each in key order", () => {
  // Due on 12-02: redos aldol, diels-alder, radical-bromination, side-reaction-only, sn1-first;
  // retests leaving-group/pericyclic (served by claisen-shift) and leaving-group/polar (by
  // sn1-second: never played, tier 2 is the closest to sn1-first's 1).
  const runs = [
    runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg")),
    runOn("diels-alder", "2026-12-01", fellFor("diels-alder", "lg")),
    ...["aldol", "side-reaction-only", "radical-bromination"].map((slug) =>
      runOn(slug, "2026-12-01", RETRY),
    ),
  ];
  expect(slugsAndKinds(sittingPlays(sittingInputsOf(runs, "2026-12-02")))).toEqual([
    ["aldol", "reactionRedo"],
    ["claisen-shift", "mistakeRetest"],
    ["diels-alder", "reactionRedo"],
    ["sn1-second", "mistakeRetest"],
    ["radical-bromination", "reactionRedo"],
    ["side-reaction-only", "reactionRedo"],
    ["sn1-first", "reactionRedo"],
  ]);
});

it("a mistake retest no other reaction can serve is left out", () => {
  // Only radical-bromination serves radical-chain, and it is already in the sitting as a redo.
  const runs = [
    runOn("radical-bromination", "2026-12-01", fellFor("radical-bromination", "chain")),
  ];
  expect(slugsAndKinds(sittingPlays(sittingInputsOf(runs, "2026-12-02")))).toEqual([
    ["radical-bromination", "reactionRedo"],
  ]);
});

it("caps a sitting at the sitting size; the count has no cap", () => {
  // A retry on each of the 11 example reactions: 11 redos due.
  const runs = SPACED_REVIEW_SLUGS.map((slug) => runOn(slug, "2026-12-01", RETRY));
  const inputs = sittingInputsOf(runs, "2026-12-02");
  expect(sittingPlays(inputs)).toHaveLength(SITTING_PLAY_COUNT);
  expect(dueCountIn(inputs)).toBe(11);
});

// stacks
const stackRuns = [
  runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg")),
  runOn("aldol", "2026-12-01", RETRY),
  runOn("diels-alder", "2026-12-01", fellFor("diels-alder", "lg")),
  runOn("radical-bromination", "2026-12-01", RETRY),
];

it("family counts add up to the whole review", () => {
  // Due: redos sn1-first, aldol, diels-alder, radical-bromination; retests polar, pericyclic.
  const countIn = (mechanismFamily: StackFilter["mechanismFamily"]): number =>
    dueCountIn(sittingInputsOf(stackRuns, "2026-12-02", { mechanismFamily, reactionClass: null }));
  expect(countIn(null)).toBe(6);
  expect([countIn("polar"), countIn("radical"), countIn("pericyclic")]).toEqual([3, 1, 2]);
});

it("a type within a family narrows both kinds", () => {
  // Polar substitution: the sn1-first redo and the polar retest (served by sn1-second);
  // the aldol (carbonyl) redo is left out.
  const plays = sittingPlays(
    sittingInputsOf(stackRuns, "2026-12-02", {
      mechanismFamily: "polar",
      reactionClass: "substitution",
    }),
  );
  expect(slugsAndKinds(plays)).toEqual([
    ["sn1-first", "reactionRedo"],
    ["sn1-second", "mistakeRetest"],
  ]);
});

// repeats after a play
// Six redos due on 12-02, in key order: aldol first, then claisen-shift, diels-alder and the
// three sn1 reactions.
const sixRedos = ["sn1-first", "sn1-second", "sn1-third", "aldol", "claisen-shift", "diels-alder"];

function sittingAfter(firstPlayRun: (play: ReviewPlay) => RunRecord): ReviewPlay[] {
  const runs = sixRedos.map((slug) => runOn(slug, "2026-12-01", RETRY));
  const inputs = sittingInputsOf(runs, "2026-12-02");
  const plays = sittingPlays(inputs);
  const firstPlay = plays[0];
  if (firstPlay?.reactionSlug !== "aldol") {
    throw new Error("the sitting should start with aldol");
  }
  return playsAfterRun(plays, firstPlayRun(firstPlay), inputs);
}

it("a clean play brings nothing back", () => {
  const rest = sittingAfter((play) =>
    runOn(play.reactionSlug, "2026-12-02", CLEAN, "spacedReview"),
  );
  expect(rest).toHaveLength(sixRedos.length - 1);
});

it("a slip brings the same reaction back three plays later, as a repeat", () => {
  const rest = sittingAfter((play) =>
    runOn(play.reactionSlug, "2026-12-02", RETRY, "spacedReview"),
  );
  expect(rest[3]).toMatchObject({ reactionSlug: "aldol", isRepeat: true });
  expect(rest).toHaveLength(sixRedos.length);
});

it("a fall with every sibling already in the sitting brings the same reaction back", () => {
  // The polar leaving-group reactions (the three sn1) are all later in this sitting.
  const rest = sittingAfter((play) =>
    runOn(play.reactionSlug, "2026-12-02", fellFor(play.reactionSlug, "lg"), "spacedReview"),
  );
  expect(rest[3]).toMatchObject({
    reactionSlug: "aldol",
    isRepeat: true,
    retestedMistakeFamily: "leaving-group",
  });
});

it("a fall chooses a sibling reaction that is not in the sitting", () => {
  const runs = [runOn("sn1-first", "2026-12-01", fellFor("sn1-first", "lg"))];
  const inputs = sittingInputsOf(runs, "2026-12-02");
  const plays = sittingPlays(inputs); // sn1-first (redo), sn1-third or sn1-second (retest)
  const fall = runOn("sn1-first", "2026-12-02", fellFor("sn1-first", "lg"), "spacedReview");
  const rest = playsAfterRun(plays, fall, inputs);
  const repeat = rest.find((play) => play.isRepeat);
  expect(repeat?.reactionSlug).not.toBe("sn1-first");
  expect(repeat?.reactionSlug).not.toBe(plays[1]?.reactionSlug);
  expect(repeat).toMatchObject({ retestedMistakeFamily: "leaving-group" });
  expect(rest.indexOf(repeat as ReviewPlay)).toBe(1); // fewer than 3 left: at the end
});

it("a repeat that goes wrong again is not repeated", () => {
  const runs = [runOn("sn1-first", "2026-12-01", RETRY)];
  const inputs = sittingInputsOf(runs, "2026-12-02");
  const slipped = playsAfterRun(
    sittingPlays(inputs),
    runOn("sn1-first", "2026-12-02", RETRY, "spacedReview"),
    inputs,
  );
  expect(slipped).toEqual([expect.objectContaining({ reactionSlug: "sn1-first", isRepeat: true })]);
  expect(
    playsAfterRun(slipped, runOn("sn1-first", "2026-12-02", RETRY, "spacedReview"), inputs),
  ).toEqual([]);
});
