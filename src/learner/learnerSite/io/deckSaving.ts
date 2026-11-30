/**
 * Reading and changing the learner's decks in the browser's storage (SPEC §5, "Decks"): each
 * change reads the stored progress, applies a pure change from learner/customDecks/ with the
 * current time, writes it back and returns it.
 */
import {
  type LearnerProgress,
  readProgress,
  writeProgress,
} from "../../learnerProgress/learnerProgress.js";
import { newDeckId, withNewDeck } from "../../customDecks/deckEditing.js";
import { type UnsavedDeck, savedDeckMatching } from "../../customDecks/deckLinks.js";
import { type ReactionMastery, masteryBySlug } from "../../learnerStatistics/reactionMastery.js";
import { browserStorage } from "./browserStorage.js";

export function storedProgress(): LearnerProgress {
  return readProgress(browserStorage);
}

export function storedMastery(): Map<string, ReactionMastery> {
  return masteryBySlug(readProgress(browserStorage));
}

/** Apply `change` (given the current ISO time) to the stored progress and save it. */
export function changeStoredProgress(
  change: (progress: LearnerProgress, now: string) => LearnerProgress,
): LearnerProgress {
  const changed = change(readProgress(browserStorage), new Date().toISOString());
  writeProgress(browserStorage, changed);
  return changed;
}

/** Make a new deck and save it; returns its id. */
export function saveNewDeck(name: string, reactionSlugs: readonly string[]): string {
  const deckId = newDeckId(Math.random);
  changeStoredProgress((progress, now) =>
    withNewDeck(progress, { deckId, name, reactionSlugs, madeAt: now }),
  );
  return deckId;
}

/**
 * Save a deck from a link or a starter deck; returns its id. One already saved with the same
 * name and reactions is not saved twice: its id is returned.
 */
export function saveUnsavedDeck(unsavedDeck: UnsavedDeck): string {
  return (
    savedDeckMatching(readProgress(browserStorage), unsavedDeck)?.deckId ??
    saveNewDeck(unsavedDeck.name, unsavedDeck.reactionSlugs)
  );
}
