/**
 * Making and changing decks (SPEC §5, "Decks"; terms in docs/schema-design.md §0). Pure: each
 * function returns new progress, or the same progress when there is nothing to change.
 */
import type { Deck, LearnerProgress } from "../learnerProgress/learnerProgress.js";

export const MAXIMUM_DECK_REACTIONS = 60;
export const MAXIMUM_DECK_NAME_LENGTH = 80;
const DECK_ID_LENGTH = 8;
const DECK_ID_CHARACTERS = "abcdefghijklmnopqrstuvwxyz0123456789";
const NAME_FOR_EMPTY = "New deck";

export interface NewDeck {
  readonly deckId: string;
  readonly name: string;
  readonly reactionSlugs: readonly string[];
  /** ISO time. */
  readonly madeAt: string;
}

/** A random deck id: eight lowercase letters and digits from `random` (0 ≤ x < 1). */
export function newDeckId(random: () => number): string {
  return Array.from(
    { length: DECK_ID_LENGTH },
    () => DECK_ID_CHARACTERS[Math.floor(random() * DECK_ID_CHARACTERS.length)] ?? "a",
  ).join("");
}

/** The name as stored: spaces squeezed, at most 80 characters; "New deck" when empty. */
export function deckNameOf(text: string): string {
  const squeezed = text.replace(/\s+/g, " ").trim().slice(0, MAXIMUM_DECK_NAME_LENGTH).trim();
  return squeezed === "" ? NAME_FOR_EMPTY : squeezed;
}

/** The slugs without repeats, at most the maximum, in their first order. */
export function deckSlugsOf(reactionSlugs: readonly string[]): string[] {
  return [...new Set(reactionSlugs)].slice(0, MAXIMUM_DECK_REACTIONS);
}

export function deckOf(progress: LearnerProgress, deckId: string): Deck | undefined {
  return progress.decks?.find((deck) => deck.deckId === deckId);
}

export function withNewDeck(progress: LearnerProgress, newDeck: NewDeck): LearnerProgress {
  const deck: Deck = {
    deckId: newDeck.deckId,
    name: deckNameOf(newDeck.name),
    reactionSlugs: deckSlugsOf(newDeck.reactionSlugs),
    createdAt: newDeck.madeAt,
    updatedAt: newDeck.madeAt,
  };
  return { ...progress, decks: [...(progress.decks ?? []), deck] };
}

/** The progress with one deck changed by `change` (and stamped), or unchanged if not found. */
function withDeckChanged(
  progress: LearnerProgress,
  deckId: string,
  changedAt: string,
  change: (deck: Deck) => Partial<Pick<Deck, "name" | "reactionSlugs">> | null,
): LearnerProgress {
  const deck = deckOf(progress, deckId);
  const changed = deck === undefined ? null : change(deck);
  if (deck === undefined || changed === null) {
    return progress;
  }
  const updated: Deck = { ...deck, ...changed, updatedAt: changedAt };
  return {
    ...progress,
    decks: (progress.decks ?? []).map((kept) => (kept.deckId === deckId ? updated : kept)),
  };
}

/** The slugs appended at the end, skipping those already there, up to the maximum. */
export function withReactionsAdded(
  progress: LearnerProgress,
  deckId: string,
  reactionSlugs: readonly string[],
  changedAt: string,
): LearnerProgress {
  return withDeckChanged(progress, deckId, changedAt, (deck) => ({
    reactionSlugs: deckSlugsOf([...deck.reactionSlugs, ...reactionSlugs]),
  }));
}

export function withReactionRemoved(
  progress: LearnerProgress,
  deckId: string,
  reactionSlug: string,
  changedAt: string,
): LearnerProgress {
  return withDeckChanged(progress, deckId, changedAt, (deck) => ({
    reactionSlugs: deck.reactionSlugs.filter((kept) => kept !== reactionSlug),
  }));
}

/** The reaction moved one place up (-1) or down (1); unchanged at either end. */
export function withReactionMoved(
  progress: LearnerProgress,
  deckId: string,
  reactionSlug: string,
  by: -1 | 1,
  changedAt: string,
): LearnerProgress {
  return withDeckChanged(progress, deckId, changedAt, (deck) => {
    const from = deck.reactionSlugs.indexOf(reactionSlug);
    const to = from + by;
    if (from === -1 || to < 0 || to >= deck.reactionSlugs.length) {
      return null;
    }
    const reordered = [...deck.reactionSlugs];
    reordered.splice(from, 1);
    reordered.splice(to, 0, reactionSlug);
    return { reactionSlugs: reordered };
  });
}

export function withDeckRenamed(
  progress: LearnerProgress,
  deckId: string,
  name: string,
  changedAt: string,
): LearnerProgress {
  return withDeckChanged(progress, deckId, changedAt, () => ({ name: deckNameOf(name) }));
}

/** The deck removed; the runs of its reactions stay. */
export function withDeckDeleted(progress: LearnerProgress, deckId: string): LearnerProgress {
  return { ...progress, decks: (progress.decks ?? []).filter((deck) => deck.deckId !== deckId) };
}
