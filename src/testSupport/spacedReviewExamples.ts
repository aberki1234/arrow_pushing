/**
 * A small hand-made catalogue and mistake-family lookup for the spaced-review tests
 * (learner/spacedReview/). Reactions, their mechanism families and the mistake families they serve:
 *
 *   slug                 classes                        tier  serves
 *   sn1-first            substitution                   1     leaving-group
 *   sn1-second           substitution                   2     leaving-group
 *   sn1-third            substitution                   3     leaving-group
 *   aldol                carbonyl, addition             2     electron-poor-atom
 *   claisen-shift        pericyclic, rearrangement      2     leaving-group
 *   diels-alder          pericyclic                     1     leaving-group
 *   radical-bromination  radical, substitution          1     radical-chain
 *   side-reaction-only   substitution                   1     (its misconception is not retested)
 *   e2-first, e2-second, e2-third   elimination         1     (nothing: fillers for a full sitting)
 *
 * Misconception ids: "lg" (leaving-group), "ep" (electron-poor-atom), "chain" (radical-chain),
 * "side" (not retested); any other id has no family.
 */
import type { Catalogue, CatalogueEntry } from "../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../learner/learnerProgress/learnerProgress.js";
import type {
  MistakeFamilyLookup,
  SpacedReviewInputs,
} from "../learner/spacedReview/spacingSchedule.js";
import type { SessionMode, StepResult } from "../learner/stepSession/stepSession.js";
import { stepOf } from "./progressExamples.js";

const REACTION_ROWS: readonly [string, readonly string[], number, string | null][] = [
  ["sn1-first", ["substitution"], 1, "leaving-group"],
  ["sn1-second", ["substitution"], 2, "leaving-group"],
  ["sn1-third", ["substitution"], 3, "leaving-group"],
  ["aldol", ["carbonyl", "addition"], 2, "electron-poor-atom"],
  ["claisen-shift", ["pericyclic", "rearrangement"], 2, "leaving-group"],
  ["diels-alder", ["pericyclic"], 1, "leaving-group"],
  ["radical-bromination", ["radical", "substitution"], 1, "radical-chain"],
  ["side-reaction-only", ["substitution"], 1, null],
  ["e2-first", ["elimination"], 1, null],
  ["e2-second", ["elimination"], 1, null],
  ["e2-third", ["elimination"], 1, null],
];

/** Every reaction slug of the example catalogue, in table order. */
export const SPACED_REVIEW_SLUGS: readonly string[] = REACTION_ROWS.map(([slug]) => slug);

const MISCONCEPTION_ID_TO_FAMILY: Readonly<Record<string, string | null>> = {
  lg: "leaving-group",
  ep: "electron-poor-atom",
  chain: "radical-chain",
  side: null,
};

function entryOf(row: (typeof REACTION_ROWS)[number]): CatalogueEntry {
  const [reactionSlug, reactionClasses, difficultyTier] = row;
  return {
    reactionSlug,
    latestReactionVersion: 1,
    reactionVersionToContentHash: { "1": "0".repeat(64) },
    title: reactionSlug,
    subtitle: null,
    reactionClasses,
    difficultyTier,
    dailyPuzzleEligible: true,
  };
}

export const SPACED_REVIEW_CATALOGUE: Catalogue = {
  formatVersion: 1,
  builtAt: "2026-11-29T00:00:00Z",
  reactions: REACTION_ROWS.map(entryOf),
  dateToDailyReactionVersionRef: {},
};

export const SPACED_REVIEW_LOOKUP: MistakeFamilyLookup = {
  // The example misconception ids are the same in every reaction, so the slug is not needed.
  mistakeFamilyOfMisconception: (...[, misconceptionId]) =>
    MISCONCEPTION_ID_TO_FAMILY[misconceptionId] ?? null,
  mistakeFamiliesServedBy: (reactionSlug) => {
    const family = REACTION_ROWS.find(([slug]) => slug === reactionSlug)?.[3];
    return family === undefined || family === null ? [] : [family];
  },
};

/** The UTC date of an ISO moment: the tests' stand-in for the learner's local date. */
export function utcDateOf(isoMoment: string): string {
  return isoMoment.slice(0, "YYYY-MM-DD".length);
}

/** A run of `reactionSlug` (version 1) at noon UTC on `localDate`. */
export function runOn(
  reactionSlug: string,
  localDate: string,
  stepResults: readonly StepResult[],
  mode: SessionMode = "practice",
  retestedMistakeFamily?: string,
): RunRecord {
  return {
    reactionVersionRef: `${reactionSlug}@1`,
    mode,
    startedAt: `${localDate}T12:00:00.000Z`,
    stepResults,
    ...(retestedMistakeFamily === undefined ? {} : { retestedMistakeFamily }),
  };
}

export const CLEAN: readonly StepResult[] = [stepOf("firstTry")];
export const RETRY: readonly StepResult[] = [stepOf("afterRetry")];

/** One step after a retry, showing the misconception `misconceptionId` of `reactionSlug`. */
export function fellFor(reactionSlug: string, misconceptionId: string): readonly StepResult[] {
  return [stepOf("afterRetry", [`misconception:${reactionSlug}/${misconceptionId}`])];
}

export function inputsOf(runs: readonly RunRecord[]): SpacedReviewInputs {
  return {
    runs,
    catalogue: SPACED_REVIEW_CATALOGUE,
    mistakeFamilyLookup: SPACED_REVIEW_LOOKUP,
    localDateOfMoment: utcDateOf,
  };
}
