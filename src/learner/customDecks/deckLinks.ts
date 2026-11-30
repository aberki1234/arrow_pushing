/**
 * Deck links (SPEC §5, "Decks"): a deck's name and slugs, readable, in the query of
 * "#/practice/deck?name=…&r=…" (the order of `r` is the deck's order). No server: the link holds
 * the whole deck. Reading a link drops malformed and repeated slugs and keeps at most 60; a slug
 * that is well formed but not in the catalogue is kept, so the deck page can list it as missing.
 */
import type { Deck, LearnerProgress } from "../learnerProgress/learnerProgress.js";
import { deckNameOf, deckSlugsOf } from "./deckEditing.js";

/** A deck opened from a link (or a starter deck): not yet in the learner's progress. */
export interface UnsavedDeck {
  readonly name: string;
  readonly reactionSlugs: readonly string[];
}

const NAME_PARAMETER = "name";
const REACTIONS_PARAMETER = "r";
const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** "name=CHEM2001+week+5&r=aldol-addition,b" (commas left readable). */
export function deckLinkQuery(deck: UnsavedDeck): string {
  const parameters = new URLSearchParams({ [NAME_PARAMETER]: deck.name });
  return `${parameters.toString()}&${REACTIONS_PARAMETER}=${deck.reactionSlugs.join(",")}`;
}

/** The deck a link's query holds; null when it holds no valid reaction (empty or broken). */
export function unsavedDeckFromQuery(query: string): UnsavedDeck | null {
  const parameters = new URLSearchParams(query);
  const reactionSlugs = deckSlugsOf(
    (parameters.get(REACTIONS_PARAMETER) ?? "")
      .split(",")
      .filter((reactionSlug) => SLUG_PATTERN.test(reactionSlug)),
  );
  if (reactionSlugs.length === 0) {
    return null;
  }
  return { name: deckNameOf(parameters.get(NAME_PARAMETER) ?? ""), reactionSlugs };
}

/** A saved deck with the same name and the same reactions in the same order, if any. */
export function savedDeckMatching(
  progress: LearnerProgress,
  unsavedDeck: UnsavedDeck,
): Deck | undefined {
  return progress.decks?.find(
    (deck) =>
      deck.name === unsavedDeck.name &&
      deck.reactionSlugs.join(",") === unsavedDeck.reactionSlugs.join(","),
  );
}
