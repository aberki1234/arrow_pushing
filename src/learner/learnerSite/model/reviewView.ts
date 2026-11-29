/**
 * The Review tab's page (SPEC §1 "Review", layout of prototype variant A, decided 2026-11-29) and
 * the line a Review play's finished view adds. Pure: the schedule's inputs and today's local date
 * come in, text and counts go out; ReviewPage.svelte and ReviewSitting.svelte only render them.
 *
 * Page states
 *   nothingYet   no spaced-review item at all: the learner has made no mistake yet.
 *   caughtUp     items exist but none is due today (in the whole review).
 *   due          something is due: the count, minutes, stack chips and the queue.
 */
import {
  type Catalogue,
  type CatalogueEntry,
  type CatalogueMistakeFamily,
  localDateText,
} from "../../../core/catalogue/catalogueReading.js";
import { mistakeFamilyLookupOf } from "../../spacedReview/catalogueMistakeFamilies.js";
import type { RunRecord } from "../../learnerProgress/learnerProgress.js";
import {
  type ReviewPlay,
  type SittingInputs,
  type StackFilter,
  WHOLE_REVIEW,
  dueCountIn,
  sittingPlays,
} from "../../spacedReview/reviewSitting.js";
import {
  type MechanismFamily,
  type SpacedReviewInputs,
  type SpacedReviewItem,
  mechanismFamilyOf,
  spacedReviewItems,
} from "../../spacedReview/spacingSchedule.js";

/** A rough time per Review play, for "about N min". */
export const MINUTES_PER_PLAY = 1.5;
/** Queue cards shown before "and N more". */
export const QUEUE_PREVIEW_LENGTH = 4;
/** Days in the "Coming up" strip, today first. */
export const COMING_UP_DAY_COUNT = 7;

export type ReviewPageState = "nothingYet" | "caughtUp" | "due";

export interface StackChip {
  readonly stackFilter: StackFilter;
  /** "Everything", "Polar", …, or a reaction class with a capital. */
  readonly label: string;
  readonly dueCount: number;
  readonly isChosen: boolean;
}

export interface ReviewQueueCard {
  readonly play: ReviewPlay;
  readonly entry: CatalogueEntry;
  /** "↺ You got this wrong yesterday" or "⚑ A past mistake, in a new reaction". */
  readonly label: string;
  readonly detail: string;
}

export interface ReviewPageView {
  readonly pageState: ReviewPageState;
  /** Due today in the chosen stack, with no cap. */
  readonly dueCount: number;
  readonly reactionRedoCount: number;
  readonly mistakeRetestCount: number;
  readonly minutes: number;
  /** Everything, then polar, radical and pericyclic. */
  readonly familyChips: readonly StackChip[];
  /** With a family chosen: "All <family>", then its classes with something due; else empty. */
  readonly classChips: readonly StackChip[];
  /** The first plays of today's sitting. */
  readonly queueCards: readonly ReviewQueueCard[];
  /** Due plays beyond the cards shown. */
  readonly moreCount: number;
  /** Items due on each of the next COMING_UP_DAY_COUNT days, today (with overdue) first. */
  readonly comingUpCounts: readonly number[];
  /** "Next review tomorrow." / "Next review in 3 days."; null when nothing is scheduled. */
  readonly nextReviewText: string | null;
}

export const MECHANISM_FAMILY_TO_LABEL: Readonly<Record<MechanismFamily, string>> = {
  polar: "Polar",
  radical: "Radical",
  pericyclic: "Pericyclic",
};

/** The schedule's inputs on the site: the catalogue's mistake families and the browser's days. */
export function scheduleInputsOf(
  catalogue: Catalogue,
  runs: readonly RunRecord[],
): SpacedReviewInputs {
  return {
    runs,
    catalogue,
    mistakeFamilyLookup: mistakeFamilyLookupOf(catalogue),
    localDateOfMoment: (isoMoment) => localDateText(new Date(isoMoment)),
  };
}

const MECHANISM_FAMILIES: readonly MechanismFamily[] = ["polar", "radical", "pericyclic"];
const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** Whole days from `earlierDate` to `laterDate` ("YYYY-MM-DD"). */
function daysBetween(earlierDate: string, laterDate: string): number {
  const earlier = Date.parse(`${earlierDate}T00:00:00Z`);
  const later = Date.parse(`${laterDate}T00:00:00Z`);
  return Math.round((later - earlier) / MILLISECONDS_PER_DAY);
}

/** "today", "yesterday" or "N days ago", from `pastDate` to `today` (both "YYYY-MM-DD"). */
export function agoText(pastDate: string, today: string): string {
  const days = daysBetween(pastDate, today);
  if (days <= 0) {
    return "today";
  }
  return days === 1 ? "yesterday" : `${String(days)} days ago`;
}

/** "tomorrow" or "in N days". */
function inDaysText(days: number): string {
  return days <= 1 ? "tomorrow" : `in ${String(days)} days`;
}

function capitalised(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function sittingInputsFor(
  scheduleInputs: SpacedReviewInputs,
  items: readonly SpacedReviewItem[],
  today: string,
  stackFilter: StackFilter,
): SittingInputs {
  return { scheduleInputs, items, today, stackFilter };
}

function familyChipsOf(inputs: SittingInputs, chosen: StackFilter): StackChip[] {
  const filters: [string, StackFilter][] = [
    ["Everything", WHOLE_REVIEW],
    ...MECHANISM_FAMILIES.map((mechanismFamily): [string, StackFilter] => [
      MECHANISM_FAMILY_TO_LABEL[mechanismFamily],
      { mechanismFamily, reactionClass: null },
    ]),
  ];
  return filters.map(([label, stackFilter]) => ({
    stackFilter,
    label,
    dueCount: dueCountIn({ ...inputs, stackFilter }),
    isChosen: stackFilter.mechanismFamily === chosen.mechanismFamily,
  }));
}

/** "All <family>", then the family's classes with something due, alphabetically. */
function classChipsOf(inputs: SittingInputs, chosen: StackFilter): StackChip[] {
  const mechanismFamily = chosen.mechanismFamily;
  if (mechanismFamily === null) {
    return [];
  }
  const classes = new Set(
    inputs.scheduleInputs.catalogue.reactions
      .filter((entry) => mechanismFamilyOf(entry.reactionClasses) === mechanismFamily)
      .flatMap((entry) => entry.reactionClasses)
      .filter((reactionClass) => reactionClass !== mechanismFamily),
  );
  const familyFilter: StackFilter = { mechanismFamily, reactionClass: null };
  const allChip: StackChip = {
    stackFilter: familyFilter,
    label: `All ${MECHANISM_FAMILY_TO_LABEL[mechanismFamily].toLowerCase()}`,
    dueCount: dueCountIn({ ...inputs, stackFilter: familyFilter }),
    isChosen: chosen.reactionClass === null,
  };
  const classChips = [...classes]
    .sort()
    .map((reactionClass) => {
      const stackFilter: StackFilter = { mechanismFamily, reactionClass };
      return {
        stackFilter,
        label: capitalised(reactionClass),
        dueCount: dueCountIn({ ...inputs, stackFilter }),
        isChosen: chosen.reactionClass === reactionClass,
      };
    })
    .filter((chip) => chip.dueCount > 0);
  return [allChip, ...classChips];
}

function queueCardOf(
  play: ReviewPlay,
  inputs: SittingInputs,
  playedSlugs: ReadonlySet<string>,
): ReviewQueueCard[] {
  const entry = inputs.scheduleInputs.catalogue.reactions.find(
    (candidate) => candidate.reactionSlug === play.reactionSlug,
  );
  const item = inputs.items.find((candidate) => candidate.itemKey === play.itemKey);
  if (entry === undefined || item === undefined) {
    return [];
  }
  const ago = agoText(item.lastMistakeDate, inputs.today);
  if (play.itemKind === "reactionRedo") {
    return [
      {
        play,
        entry,
        label: `↺ You got this wrong ${ago}`,
        detail: "Same reaction again: can you draw it without help now?",
      },
    ];
  }
  const freshness = playedSlugs.has(play.reactionSlug) ? "familiar" : "new";
  return [
    {
      play,
      entry,
      label: `⚑ A past mistake, in a ${freshness} reaction`,
      detail:
        `It tests a mistake you made ${ago}. Which one is shown after you finish, so it ` +
        "does not give the answer away.",
    },
  ];
}

function comingUpCountsOf(items: readonly SpacedReviewItem[], today: string): number[] {
  const live = items.filter((item) => !item.retired);
  return Array.from(
    { length: COMING_UP_DAY_COUNT },
    (...[, dayIndex]) =>
      live.filter((item) => {
        const dayOffset = daysBetween(today, item.dueDate);
        return dayIndex === 0 ? dayOffset <= 0 : dayOffset === dayIndex;
      }).length,
  );
}

function nextReviewTextOf(items: readonly SpacedReviewItem[], today: string): string | null {
  const nextDue = items
    .filter((item) => !item.retired && item.dueDate > today)
    .map((item) => item.dueDate)
    .sort()[0];
  return nextDue === undefined ? null : `Next review ${inDaysText(daysBetween(today, nextDue))}.`;
}

/** Everything the Review page shows for the chosen stack. */
export function reviewPageView(
  scheduleInputs: SpacedReviewInputs,
  today: string,
  stackFilter: StackFilter,
): ReviewPageView {
  const items = spacedReviewItems(scheduleInputs);
  const inputs = sittingInputsFor(scheduleInputs, items, today, stackFilter);
  const plays = sittingPlays(inputs);
  const dueCount = dueCountIn(inputs);
  const wholeDueCount = dueCountIn({ ...inputs, stackFilter: WHOLE_REVIEW });
  const playedSlugs = new Set(
    scheduleInputs.runs.map((run) => run.reactionVersionRef.split("@")[0] ?? ""),
  );
  const pageState: ReviewPageState =
    items.length === 0 ? "nothingYet" : wholeDueCount === 0 ? "caughtUp" : "due";
  const reactionRedoCount = plays.filter((play) => play.itemKind === "reactionRedo").length;
  const queueCards = plays
    .slice(0, QUEUE_PREVIEW_LENGTH)
    .flatMap((play) => queueCardOf(play, inputs, playedSlugs));
  return {
    pageState,
    dueCount,
    reactionRedoCount,
    mistakeRetestCount: plays.length - reactionRedoCount,
    minutes: Math.max(1, Math.round(dueCount * MINUTES_PER_PLAY)),
    familyChips: familyChipsOf(inputs, stackFilter),
    classChips: classChipsOf(inputs, stackFilter),
    queueCards,
    moreCount: Math.max(0, dueCount - queueCards.length),
    comingUpCounts: comingUpCountsOf(items, today),
    nextReviewText: nextReviewTextOf(items, today),
  };
}

/** Home's line: "N past mistakes to review" when something is due in the whole review. */
export function reviewDueLine(scheduleInputs: SpacedReviewInputs, today: string): string | null {
  const items = spacedReviewItems(scheduleInputs);
  const dueCount = dueCountIn(sittingInputsFor(scheduleInputs, items, today, WHOLE_REVIEW));
  if (dueCount === 0) {
    return null;
  }
  return `${String(dueCount)} past mistake${dueCount === 1 ? "" : "s"} to review`;
}

/** What a Review play's finished view adds (SPEC §1 "Review", "Finished view of a Review play"). */
export interface ReviewPlayOutcome {
  /** "This tested: <name>" for a mistake retest; null for a reaction redo. */
  readonly testedHeading: string | null;
  /** The mistake family's one-line rule; null for a reaction redo. */
  readonly rule: string | null;
  /** "✓ You avoided it · next check in 7 days", "✕ You fell for it again · back tomorrow", … */
  readonly verdict: string;
  /** "Also made: <name> (added to Review)", one per other retested family fallen for. */
  readonly alsoMadeLines: readonly string[];
}

/**
 * The outcome of `play`, played as `run` (already recorded: `scheduleInputsAfter.runs` holds it).
 * `mistakeFamilies`: the catalogue's, for names and rules (a missing one shows its slug).
 */
export function reviewPlayOutcome(
  play: ReviewPlay,
  run: RunRecord,
  scheduleInputsAfter: SpacedReviewInputs,
  mistakeFamilies: readonly CatalogueMistakeFamily[],
): ReviewPlayOutcome {
  const playDate = scheduleInputsAfter.localDateOfMoment(run.startedAt);
  const item = spacedReviewItems(scheduleInputsAfter).find(
    (candidate) => candidate.itemKey === play.itemKey,
  );
  const fallenFamilies = familiesFallenFor(run, scheduleInputsAfter);
  const familyOf = (slug: string): CatalogueMistakeFamily | undefined =>
    mistakeFamilies.find((family) => family.mistakeFamilySlug === slug);
  const tested = play.retestedMistakeFamily;
  const alsoMadeLines = fallenFamilies
    .filter((slug) => slug !== tested)
    .map((slug) => `Also made: ${familyOf(slug)?.name ?? slug} (added to Review)`);
  if (tested !== null && play.itemKind === "mistakeRetest") {
    const fellAgain = fallenFamilies.includes(tested);
    return {
      testedHeading: `This tested: ${familyOf(tested)?.name ?? tested}`,
      rule: familyOf(tested)?.rule ?? null,
      verdict: fellAgain
        ? "✕ You fell for it again · back tomorrow"
        : `✓ You avoided it · ${nextText(item, playDate, "next check")}`,
      alsoMadeLines,
    };
  }
  const isClean = run.stepResults.every((stepResult) => stepResult.stepOutcome === "firstTry");
  const cleanVerdict =
    item === undefined || item.retired
      ? "✓ Retired: you have got this one"
      : `✓ Clean · ${nextText(item, playDate, "next review")}`;
  return {
    testedHeading: null,
    rule: null,
    verdict: isClean ? cleanVerdict : "↺ Back tomorrow",
    alsoMadeLines,
  };
}

/** "next check in 3 days", or the retirement text when the item has just been retired. */
function nextText(item: SpacedReviewItem | undefined, playDate: string, noun: string): string {
  if (item === undefined || item.retired) {
    return "retired: you have got this one";
  }
  return `${noun} ${inDaysText(daysBetween(playDate, item.dueDate))}`;
}

/** The retested mistake families a run fell for, in the order shown. */
function familiesFallenFor(run: RunRecord, scheduleInputs: SpacedReviewInputs): string[] {
  const reactionSlug = run.reactionVersionRef.split("@")[0] ?? "";
  const families = run.stepResults
    .flatMap((stepResult) => stepResult.feedbackIdsShown)
    .filter((feedbackId) => feedbackId.startsWith("misconception:"))
    .map((feedbackId) =>
      scheduleInputs.mistakeFamilyLookup.mistakeFamilyOfMisconception(
        reactionSlug,
        feedbackId.split("/")[1] ?? "",
      ),
    )
    .filter((family): family is string => family !== null);
  return [...new Set(families)];
}
