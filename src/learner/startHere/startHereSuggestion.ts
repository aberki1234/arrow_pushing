/**
 * Start here's level choice and the suggestion it leads to (SPEC §5, "Start here"): a level opens
 * My decks with its starter deck marked, and a line naming the level, the deck and its track in
 * Learn. The mark comes from the address only, so the line is found from the suggested deck.
 */
import type { StartHere } from "../../core/startHereFiles/startHereFiles.js";

export interface LevelChoice {
  readonly name: string;
  readonly description: string;
  readonly href: string;
}

export interface Suggestion {
  readonly lineText: string;
  /** null when the level's track is not in the catalogue. */
  readonly trackLinkText: string | null;
  readonly trackHref: string | null;
}

/** What suggestionOf reads of the catalogue. */
export interface SuggestionSources {
  readonly startHere?: StartHere;
  readonly starterDecks?: readonly { readonly starterDeckSlug: string; readonly name: string }[];
  readonly tracks?: readonly { readonly trackSlug: string; readonly title: string }[];
}

const NOT_SURE = { name: "Not sure", description: "Start with the first-year deck" } as const;

function suggestedDecksHref(starterDeckSlug: string): string {
  return `#/practice/decks?suggested=${starterDeckSlug}`;
}

/** Each level, then Not sure, which leads where the first level does. */
export function levelChoicesOf(startHere: StartHere): LevelChoice[] {
  const choices = startHere.levels.map((level) => ({
    name: level.name,
    description: level.description,
    href: suggestedDecksHref(level.suggestedStarterDeckSlug),
  }));
  const [first] = choices;
  return first === undefined ? [] : [...choices, { ...NOT_SURE, href: first.href }];
}

export function suggestionOf(
  sources: SuggestionSources,
  starterDeckSlug: string,
): Suggestion | null {
  const level = sources.startHere?.levels.find(
    (candidate) => candidate.suggestedStarterDeckSlug === starterDeckSlug,
  );
  const deck = sources.starterDecks?.find((each) => each.starterDeckSlug === starterDeckSlug);
  if (level === undefined || deck === undefined) {
    return null;
  }
  const track = sources.tracks?.find((each) => each.trackSlug === level.suggestedTrackSlug);
  const deckLine = `Suggested for ${level.name.toLowerCase()}: ${deck.name}`;
  if (track === undefined) {
    return { lineText: deckLine, trackLinkText: null, trackHref: null };
  }
  return {
    lineText: `${deckLine}${/[.?!]$/.test(deckLine) ? "" : "."} Prefer a guided path?`,
    trackLinkText: `The ${track.title} track in Learn →`,
    trackHref: `#/learn?suggested=${track.trackSlug}`,
  };
}
