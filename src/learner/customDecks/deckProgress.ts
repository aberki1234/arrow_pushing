/**
 * A deck's progress (SPEC §5, "Decks"): "7 of 12 mastered · 9 practised", Practise next and
 * Next in deck, worked out from mastery and never stored. A reaction no longer in the catalogue
 * is listed as missing and skipped.
 */
import { MASTERED_PERCENT } from "../learnerStatistics/reactionMastery.js";

/** The part of a reaction's mastery read here (learnerStatistics/reactionMastery.ts). */
export interface MasteryPercent {
  readonly masteryPercent: number;
}

export interface DeckReactionMark {
  readonly reactionSlug: string;
  readonly isInCatalogue: boolean;
  /** null: never finished. */
  readonly masteryPercent: number | null;
}

export interface DeckProgress {
  /** Reactions still in the catalogue. */
  readonly reactionCount: number;
  readonly masteredCount: number;
  readonly practisedCount: number;
  /** In deck order. */
  readonly reactionMarks: readonly DeckReactionMark[];
  readonly missingSlugs: readonly string[];
  /** The first reaction in deck order not mastered; null when none. */
  readonly practiseNextSlug: string | null;
  /** A non-empty deck whose every reaction is mastered. */
  readonly isAllMastered: boolean;
}

function isMastered(mark: DeckReactionMark): boolean {
  return mark.masteryPercent === MASTERED_PERCENT;
}

export function deckProgressOf(
  reactionSlugs: readonly string[],
  catalogueSlugs: ReadonlySet<string>,
  slugToMastery: ReadonlyMap<string, MasteryPercent>,
): DeckProgress {
  const reactionMarks = reactionSlugs.map((reactionSlug) => ({
    reactionSlug,
    isInCatalogue: catalogueSlugs.has(reactionSlug),
    masteryPercent: slugToMastery.get(reactionSlug)?.masteryPercent ?? null,
  }));
  const present = reactionMarks.filter((mark) => mark.isInCatalogue);
  const masteredCount = present.filter(isMastered).length;
  return {
    reactionCount: present.length,
    masteredCount,
    practisedCount: present.filter((mark) => mark.masteryPercent !== null).length,
    reactionMarks,
    missingSlugs: reactionMarks
      .filter((mark) => !mark.isInCatalogue)
      .map((mark) => mark.reactionSlug),
    practiseNextSlug: present.find((mark) => !isMastered(mark))?.reactionSlug ?? null,
    isAllMastered: present.length > 0 && masteredCount === present.length,
  };
}

/**
 * The first reaction after `currentSlug`, in deck order and wrapping, that is in the catalogue
 * and not mastered; never `currentSlug` itself. From the start when it is not in the deck.
 */
export function nextInDeck(
  reactionSlugs: readonly string[],
  currentSlug: string,
  catalogueSlugs: ReadonlySet<string>,
  slugToMastery: ReadonlyMap<string, MasteryPercent>,
): string | null {
  const at = reactionSlugs.indexOf(currentSlug);
  const inTurn = [...reactionSlugs.slice(at + 1), ...reactionSlugs.slice(0, at + 1)];
  return (
    inTurn.find(
      (reactionSlug) =>
        reactionSlug !== currentSlug &&
        catalogueSlugs.has(reactionSlug) &&
        slugToMastery.get(reactionSlug)?.masteryPercent !== MASTERED_PERCENT,
    ) ?? null
  );
}
