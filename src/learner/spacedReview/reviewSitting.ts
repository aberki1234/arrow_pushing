/**
 * A review sitting (SPEC §1 "Review", decided 2026-11-29): which reactions the Review tab plays
 * today, in which order, and what comes back after a play.
 *
 * Terms (docs/schema-design.md §0; spacingSchedule.ts)
 *   review sitting   up to SITTING_PLAY_COUNT plays, plus repeats; "Review 10 more" starts another.
 *   review play      one reaction to play in the sitting, for one spaced-review item.
 *   stack            what the learner narrowed the review to: everything, one mechanism family, or
 *                    one reaction class (type) within it.
 *
 * Steps
 *   1. Due items: not retired, due today or earlier; overdue first.
 *   2. Each item in the stack becomes a play. A reaction redo plays its own reaction. A mistake
 *      retest plays a reaction that serves its mistake family, in its mechanism family and the
 *      stack, not already in the sitting and not the reaction it was made in (unless no other is
 *      left): never played first, then the difficulty tier closest to that reaction's, then the
 *      one played longest ago. A retest with no such reaction is left out of this stack.
 *   3. The two kinds alternate (redo, retest, redo, …) so new reactions are spread out; the first
 *      SITTING_PLAY_COUNT make the sitting.
 *   4. After a play: a fall for a retested mistake family brings in another reaction serving that
 *      family REPEAT_GAP_IN_PLAYS plays later (the same reaction if none is left); a slip brings
 *      the same reaction back REPEAT_GAP_IN_PLAYS plays later; a clean play, or a repeat, brings
 *      nothing.
 */
import type { CatalogueEntry } from "../../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../learnerProgress/learnerProgress.js";
import {
  type MechanismFamily,
  type SpacedReviewInputs,
  type SpacedReviewItem,
  type SpacedReviewItemKind,
  mechanismFamilyOf,
} from "./spacingSchedule.js";

/** Plays in one sitting before "Review 10 more" (owner, 2026-11-29). */
export const SITTING_PLAY_COUNT = 10;
/** A repeat comes back after this many other plays (or at the end of a shorter sitting). */
export const REPEAT_GAP_IN_PLAYS = 3;

export interface StackFilter {
  /** null: every mechanism family. */
  readonly mechanismFamily: MechanismFamily | null;
  /** null: every reaction class of the family. */
  readonly reactionClass: string | null;
}

export const WHOLE_REVIEW: StackFilter = { mechanismFamily: null, reactionClass: null };

export interface ReviewPlay {
  readonly reactionSlug: string;
  /** The spaced-review item it is for (spacingSchedule.ts itemKey). */
  readonly itemKey: string;
  readonly itemKind: SpacedReviewItemKind;
  /** The mistake family a mistake-retest play is for, recorded on its run; null for a redo. */
  readonly retestedMistakeFamily: string | null;
  /** A repeat within the sitting, after a slip or a fall; it is not repeated again. */
  readonly isRepeat: boolean;
}

export interface SittingInputs {
  /** The runs, catalogue and lookup the items were worked out from. */
  readonly scheduleInputs: SpacedReviewInputs;
  readonly items: readonly SpacedReviewItem[];
  /** The learner's local date, "YYYY-MM-DD". */
  readonly today: string;
  readonly stackFilter: StackFilter;
}

/** Items to review today: not retired, due today or earlier; overdue first, then by key. */
export function dueItems(items: readonly SpacedReviewItem[], today: string): SpacedReviewItem[] {
  return items
    .filter((item) => !item.retired && item.dueDate <= today)
    .sort(
      (one, other) =>
        one.dueDate.localeCompare(other.dueDate) || one.itemKey.localeCompare(other.itemKey),
    );
}

function isInStack(entry: CatalogueEntry, stackFilter: StackFilter): boolean {
  const inFamily =
    stackFilter.mechanismFamily === null ||
    mechanismFamilyOf(entry.reactionClasses) === stackFilter.mechanismFamily;
  const inClass =
    stackFilter.reactionClass === null || entry.reactionClasses.includes(stackFilter.reactionClass);
  return inFamily && inClass;
}

/** The local date each reaction slug was last played, from the runs. */
function slugToLastPlayedDate(scheduleInputs: SpacedReviewInputs): Map<string, string> {
  const lastPlayed = new Map<string, string>();
  for (const run of scheduleInputs.runs) {
    const slug = run.reactionVersionRef.split("@")[0] ?? "";
    const localDate = scheduleInputs.localDateOfMoment(run.startedAt);
    if ((lastPlayed.get(slug) ?? "") < localDate) {
      lastPlayed.set(slug, localDate);
    }
  }
  return lastPlayed;
}

interface ReactionChoice {
  readonly mistakeFamilySlug: string;
  readonly mechanismFamily: MechanismFamily;
  /** The reaction the mistake was made in: its tier is the target; used only as a last resort. */
  readonly originReactionSlug: string;
  /** Reactions that may not be chosen (already in the sitting). */
  readonly excludedSlugs: ReadonlySet<string>;
}

/**
 * The reaction to serve a mistake family through (step 2 of the module docstring), or null.
 * Never played first, then the closest tier to the origin's, then played longest ago, then slug.
 */
function reactionServing(choice: ReactionChoice, inputs: SittingInputs): string | null {
  const { catalogue, mistakeFamilyLookup } = inputs.scheduleInputs;
  const lastPlayed = slugToLastPlayedDate(inputs.scheduleInputs);
  const originTier =
    catalogue.reactions.find((entry) => entry.reactionSlug === choice.originReactionSlug)
      ?.difficultyTier ?? 1;
  const candidates = catalogue.reactions.filter(
    (entry) =>
      !choice.excludedSlugs.has(entry.reactionSlug) &&
      mechanismFamilyOf(entry.reactionClasses) === choice.mechanismFamily &&
      isInStack(entry, inputs.stackFilter) &&
      mistakeFamilyLookup
        .mistakeFamiliesServedBy(entry.reactionSlug)
        .includes(choice.mistakeFamilySlug),
  );
  const sortKey = (entry: CatalogueEntry): [number, number, number, string, string] => [
    entry.reactionSlug === choice.originReactionSlug ? 1 : 0,
    lastPlayed.has(entry.reactionSlug) ? 1 : 0,
    Math.abs(entry.difficultyTier - originTier),
    lastPlayed.get(entry.reactionSlug) ?? "",
    entry.reactionSlug,
  ];
  const ordered = [...candidates].sort((one, other) => compareKeys(sortKey(one), sortKey(other)));
  return ordered[0]?.reactionSlug ?? null;
}

function compareKeys(
  one: readonly (number | string)[],
  other: readonly (number | string)[],
): number {
  for (let i = 0; i < one.length; i++) {
    const [first, second] = [one[i] ?? 0, other[i] ?? 0];
    if (first !== second) {
      return first < second ? -1 : 1;
    }
  }
  return 0;
}

/** Every due play in the stack, the two kinds alternating, with no limit. */
function allDuePlays(inputs: SittingInputs): ReviewPlay[] {
  const { catalogue } = inputs.scheduleInputs;
  const due = dueItems(inputs.items, inputs.today);
  const redoPlays: ReviewPlay[] = due
    .filter((item) => item.itemKind === "reactionRedo")
    .filter((item) => {
      const entry = catalogue.reactions.find(
        (candidate) => candidate.reactionSlug === item.reactionSlug,
      );
      return entry !== undefined && isInStack(entry, inputs.stackFilter);
    })
    .map((item) => ({ ...playOf(item, item.reactionSlug), retestedMistakeFamily: null }));
  const usedSlugs = new Set(redoPlays.map((play) => play.reactionSlug));
  const retestPlays: ReviewPlay[] = [];
  for (const item of due.filter((candidate) => candidate.itemKind === "mistakeRetest")) {
    const mistakeFamilySlug = item.mistakeFamilySlug ?? "";
    const reactionSlug = reactionServing(
      {
        mistakeFamilySlug,
        mechanismFamily: item.mechanismFamily,
        originReactionSlug: item.reactionSlug,
        excludedSlugs: usedSlugs,
      },
      inputs,
    );
    if (reactionSlug !== null) {
      usedSlugs.add(reactionSlug);
      retestPlays.push({ ...playOf(item, reactionSlug), retestedMistakeFamily: mistakeFamilySlug });
    }
  }
  return alternated(redoPlays, retestPlays);
}

function playOf(
  item: SpacedReviewItem,
  reactionSlug: string,
): Omit<ReviewPlay, "retestedMistakeFamily"> {
  return { reactionSlug, itemKey: item.itemKey, itemKind: item.itemKind, isRepeat: false };
}

/** redo, retest, redo, retest, …, then the rest of the longer list. */
function alternated(
  redoPlays: readonly ReviewPlay[],
  retestPlays: readonly ReviewPlay[],
): ReviewPlay[] {
  const plays: ReviewPlay[] = [];
  for (let i = 0; i < Math.max(redoPlays.length, retestPlays.length); i++) {
    const redo = redoPlays[i];
    const retest = retestPlays[i];
    if (redo !== undefined) {
      plays.push(redo);
    }
    if (retest !== undefined) {
      plays.push(retest);
    }
  }
  return plays;
}

/** Today's sitting in the stack: at most SITTING_PLAY_COUNT plays. */
export function sittingPlays(inputs: SittingInputs): ReviewPlay[] {
  return allDuePlays(inputs).slice(0, SITTING_PLAY_COUNT);
}

/** How many plays are due today in the stack, with no limit (the counts on the stack chips). */
export function dueCountIn(inputs: SittingInputs): number {
  return allDuePlays(inputs).length;
}

/** The repeat after a play that was not clean (step 4 of the module docstring). */
function repeatOf(
  play: ReviewPlay,
  run: RunRecord,
  laterPlays: readonly ReviewPlay[],
  inputs: SittingInputs,
): ReviewPlay {
  const { catalogue, mistakeFamilyLookup } = inputs.scheduleInputs;
  const fallenFamily = run.stepResults
    .flatMap((stepResult) => stepResult.feedbackIdsShown)
    .filter((feedbackId) => feedbackId.startsWith("misconception:"))
    .map((feedbackId) =>
      mistakeFamilyLookup.mistakeFamilyOfMisconception(
        play.reactionSlug,
        feedbackId.split("/")[1] ?? "",
      ),
    )
    .find((family): family is string => family !== null);
  const repeat: ReviewPlay = { ...play, isRepeat: true };
  if (fallenFamily === undefined) {
    return repeat;
  }
  const entry = catalogue.reactions.find(
    (candidate) => candidate.reactionSlug === play.reactionSlug,
  );
  const sibling = reactionServing(
    {
      mistakeFamilySlug: fallenFamily,
      mechanismFamily: mechanismFamilyOf(entry?.reactionClasses ?? []),
      originReactionSlug: play.reactionSlug,
      excludedSlugs: new Set([play.reactionSlug, ...laterPlays.map((later) => later.reactionSlug)]),
    },
    inputs,
  );
  return {
    ...repeat,
    reactionSlug: sibling ?? play.reactionSlug,
    retestedMistakeFamily: fallenFamily,
  };
}

/** The rest of the sitting after the first play was played as `run`, with any repeat put in. */
export function playsAfterRun(
  plays: readonly ReviewPlay[],
  run: RunRecord,
  inputs: SittingInputs,
): ReviewPlay[] {
  const [play, ...laterPlays] = plays;
  const isClean = run.stepResults.every((stepResult) => stepResult.stepOutcome === "firstTry");
  if (play === undefined || isClean || play.isRepeat) {
    return laterPlays;
  }
  const repeat = repeatOf(play, run, laterPlays, inputs);
  const position = Math.min(REPEAT_GAP_IN_PLAYS, laterPlays.length);
  return [...laterPlays.slice(0, position), repeat, ...laterPlays.slice(position)];
}
