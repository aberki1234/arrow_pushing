/**
 * Spaced review's schedule (SPEC §1 "Review", decided 2026-11-29): every spaced-review item, its
 * spacing level and due date, worked out from the stored runs. Nothing about the schedule is
 * stored, so export, import, reset and a change of rules simply recompute it.
 *
 * Terms (docs/schema-design.md §0)
 *   reaction redo      made when a step of a reaction is not first try; the same reaction comes
 *                      back. Keyed by reaction slug.
 *   mistake retest     made by falling for a misconception of a retested mistake family; it comes
 *                      back in a different reaction with the same family. One per mistake family
 *                      and mechanism family.
 *   mechanism family   polar, radical or pericyclic, read from a reaction's classes.
 *   spacing level      0-4: the gap before the item is due again is SPACING_GAP_DAYS[level].
 *   local date         the learner's calendar day, "YYYY-MM-DD", as the daily puzzle uses.
 *
 * Steps, run by run in time order
 *   1. A run with any step not first try makes or resets its reaction redo: level 0, due the next
 *      day. A clean run of a due reaction redo moves it up a level, or retires it from level 4.
 *   2. Each misconception shown whose mistake family is retested makes or resets the mistake retest
 *      of that family in the run's mechanism family (level 0, due the next day, made in this run).
 *   3. A Review play for a due mistake retest (`retestedMistakeFamily`, same mechanism family) in
 *      which that family was not fallen for moves the retest up a level, or retires it.
 *   Avoiding a trap anywhere else changes nothing; items of reactions no longer in the catalogue
 *   are dropped.
 *
 * Worked example: a retry on 2026-12-01 makes a redo due 12-02; clean on 12-02 → level 1, due
 * 12-05; clean on 12-05 → level 2, due 12-12; then 12-26, then 2027-01-25; clean then → retired.
 */
import type { Catalogue } from "../../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../learnerProgress/learnerProgress.js";

/** Days until an item is due again, by spacing level (position = level). */
export const SPACING_GAP_DAYS: readonly number[] = [1, 3, 7, 14, 30];

export type MechanismFamily = "polar" | "radical" | "pericyclic";
export type SpacedReviewItemKind = "reactionRedo" | "mistakeRetest";

/**
 * What the schedule needs to know about mistake families (built from content/mistakeFamilies.json
 * and the reactions' misconceptions).
 */
export interface MistakeFamilyLookup {
  /** The retested mistake family of a reaction's misconception, or null (none, or not retested). */
  mistakeFamilyOfMisconception(reactionSlug: string, misconceptionId: string): string | null;
  /** The retested mistake families a reaction can serve: the families of its misconceptions. */
  mistakeFamiliesServedBy(reactionSlug: string): readonly string[];
}

export interface SpacedReviewItem {
  readonly itemKind: SpacedReviewItemKind;
  /** "reactionRedo:<slug>" or "mistakeRetest:<mistake family>/<mechanism family>". */
  readonly itemKey: string;
  /** reactionRedo: the reaction. mistakeRetest: the reaction of the latest fall. */
  readonly reactionSlug: string;
  /** mistakeRetest only; null for a reaction redo. */
  readonly mistakeFamilySlug: string | null;
  readonly mechanismFamily: MechanismFamily;
  readonly spacingLevel: number;
  /** Local date it is next due, "YYYY-MM-DD". */
  readonly dueDate: string;
  readonly retired: boolean;
  /** Local date of the latest mistake that reset it. */
  readonly lastMistakeDate: string;
}

export interface SpacedReviewInputs {
  readonly runs: readonly RunRecord[];
  readonly catalogue: Catalogue;
  readonly mistakeFamilyLookup: MistakeFamilyLookup;
  /** The learner's local date of an ISO moment (localDateText in the browser). */
  readonly localDateOfMoment: (isoMoment: string) => string;
}

const LAST_SPACING_LEVEL = SPACING_GAP_DAYS.length - 1;
const MISCONCEPTION_PREFIX = "misconception:";

/** Radical if the classes include radical, then pericyclic, otherwise polar. */
export function mechanismFamilyOf(reactionClasses: readonly string[]): MechanismFamily {
  if (reactionClasses.includes("radical")) {
    return "radical";
  }
  return reactionClasses.includes("pericyclic") ? "pericyclic" : "polar";
}

/** "2026-12-30" plus 3 days is "2027-01-02". */
export function localDatePlusDays(localDate: string, dayCount: number): string {
  // Calendar arithmetic at UTC midnight, so no daylight-saving change can shift the day.
  const moment = new Date(`${localDate}T00:00:00Z`);
  moment.setUTCDate(moment.getUTCDate() + dayCount);
  return moment.toISOString().slice(0, "YYYY-MM-DD".length);
}

/** The reaction slug of a "<slug>@<version>" ref. */
function slugOfRef(reactionVersionRef: string): string {
  return reactionVersionRef.split("@")[0] ?? reactionVersionRef;
}

/** An item reset by a mistake on `localDate`: level 0, due the next day. */
function afterMistake(
  identity: Pick<
    SpacedReviewItem,
    "itemKind" | "itemKey" | "mistakeFamilySlug" | "mechanismFamily"
  >,
  reactionSlug: string,
  localDate: string,
): SpacedReviewItem {
  return {
    ...identity,
    reactionSlug,
    spacingLevel: 0,
    dueDate: localDatePlusDays(localDate, SPACING_GAP_DAYS[0] ?? 1),
    retired: false,
    lastMistakeDate: localDate,
  };
}

/** A clean pass of a due item on `localDate`: up a level, or retired from the last level. */
function afterCleanPass(item: SpacedReviewItem, localDate: string): SpacedReviewItem {
  if (item.retired || item.dueDate > localDate) {
    return item;
  }
  if (item.spacingLevel === LAST_SPACING_LEVEL) {
    return { ...item, retired: true };
  }
  const spacingLevel = item.spacingLevel + 1;
  const gapDays = SPACING_GAP_DAYS[spacingLevel] ?? 1;
  return { ...item, spacingLevel, dueDate: localDatePlusDays(localDate, gapDays) };
}

/** The retested mistake families of the misconceptions a run showed, without repeats. */
function mistakeFamiliesFallenFor(run: RunRecord, lookup: MistakeFamilyLookup): string[] {
  const reactionSlug = slugOfRef(run.reactionVersionRef);
  const families = run.stepResults
    .flatMap((stepResult) => stepResult.feedbackIdsShown)
    .filter((feedbackId) => feedbackId.startsWith(MISCONCEPTION_PREFIX))
    .map((feedbackId) => {
      const misconceptionId = feedbackId.slice(MISCONCEPTION_PREFIX.length).split("/")[1] ?? "";
      return lookup.mistakeFamilyOfMisconception(reactionSlug, misconceptionId);
    })
    .filter((family): family is string => family !== null);
  return [...new Set(families)];
}

/** One run applied to the items so far (keyed by itemKey, in the order first made). */
function applyRun(
  keyToItem: Map<string, SpacedReviewItem>,
  run: RunRecord,
  mechanismFamily: MechanismFamily,
  inputs: SpacedReviewInputs,
): void {
  const reactionSlug = slugOfRef(run.reactionVersionRef);
  const localDate = inputs.localDateOfMoment(run.startedAt);
  const redoKey = `reactionRedo:${reactionSlug}`;
  const isClean = run.stepResults.every((stepResult) => stepResult.stepOutcome === "firstTry");
  const redo = keyToItem.get(redoKey);
  if (!isClean) {
    const identity = {
      itemKind: "reactionRedo",
      itemKey: redoKey,
      mistakeFamilySlug: null,
    } as const;
    keyToItem.set(redoKey, afterMistake({ ...identity, mechanismFamily }, reactionSlug, localDate));
  } else if (redo !== undefined) {
    keyToItem.set(redoKey, afterCleanPass(redo, localDate));
  }
  const fallenFamilies = mistakeFamiliesFallenFor(run, inputs.mistakeFamilyLookup);
  for (const mistakeFamilySlug of fallenFamilies) {
    const itemKey = `mistakeRetest:${mistakeFamilySlug}/${mechanismFamily}`;
    const identity = { itemKind: "mistakeRetest", itemKey, mistakeFamilySlug } as const;
    keyToItem.set(itemKey, afterMistake({ ...identity, mechanismFamily }, reactionSlug, localDate));
  }
  const retested = run.mode === "spacedReview" ? run.retestedMistakeFamily : undefined;
  if (retested !== undefined && !fallenFamilies.includes(retested)) {
    const itemKey = `mistakeRetest:${retested}/${mechanismFamily}`;
    const retest = keyToItem.get(itemKey);
    if (retest !== undefined) {
      keyToItem.set(itemKey, afterCleanPass(retest, localDate));
    }
  }
}

/** Every spaced-review item, retired ones included, in the order they were first made. */
export function spacedReviewItems(inputs: SpacedReviewInputs): SpacedReviewItem[] {
  const slugToClasses = new Map(
    inputs.catalogue.reactions.map((entry) => [entry.reactionSlug, entry.reactionClasses]),
  );
  const keyToItem = new Map<string, SpacedReviewItem>();
  const runsInTimeOrder = [...inputs.runs].sort((one, other) =>
    one.startedAt.localeCompare(other.startedAt),
  );
  for (const run of runsInTimeOrder) {
    const reactionClasses = slugToClasses.get(slugOfRef(run.reactionVersionRef));
    // A reaction no longer in the catalogue cannot be played again: it makes no item.
    if (reactionClasses !== undefined) {
      applyRun(keyToItem, run, mechanismFamilyOf(reactionClasses), inputs);
    }
  }
  return [...keyToItem.values()];
}
