/**
 * The words and links of the deck pages (SPEC §5, "Decks").
 */
import { type UnsavedDeck, deckLinkQuery } from "../../customDecks/deckLinks.js";
import type { DeckProgress } from "../../customDecks/deckProgress.js";
import { type SiteRoute, deckRouteHash } from "./siteRoutes.js";

const DECK_ROUTE_NAMES: ReadonlySet<SiteRoute["routeName"]> = new Set([
  "decks",
  "deck",
  "deckPlay",
  "deckLink",
  "starterDeck",
]);

/** What the step screen shows when a reaction is played from a deck. */
export interface DeckPlayContext {
  readonly deckHref: string;
  readonly deckName: string;
  /** "CHEM2001 week 5 · 2 of 12". */
  readonly breadcrumbText: string;
  /** Worked out when the run is finished, so that run's mastery counts. */
  readonly afterRun: () => DeckAfterRun;
}

export interface DeckAfterRun {
  /** Next in deck; null when every other reaction is mastered. */
  readonly next: { readonly href: string; readonly title: string } | null;
  readonly isDeckMastered: boolean;
}

/** "7 of 12 mastered · 9 practised". */
export function deckProgressText(progress: DeckProgress): string {
  return (
    `${String(progress.masteredCount)} of ${String(progress.reactionCount)} mastered · ` +
    `${String(progress.practisedCount)} practised`
  );
}

/** The share of the deck mastered, in percent, for its bar (0 for an empty deck). */
export function masteredShare(progress: DeckProgress): number {
  const percent = 100;
  return progress.reactionCount === 0
    ? 0
    : (percent * progress.masteredCount) / progress.reactionCount;
}

/** "Start" before any reaction of the deck is practised, then "Practise next". */
export function practiseNextVerb(progress: DeckProgress): string {
  return progress.practisedCount === 0 ? "Start" : "Practise next";
}

/** "CHEM2001 week 5 · 2 of 12". */
export function deckBreadcrumbText(
  deckName: string,
  reactionSlugs: readonly string[],
  reactionSlug: string,
): string {
  const position = reactionSlugs.indexOf(reactionSlug) + 1;
  return `${deckName} · ${String(position)} of ${String(reactionSlugs.length)}`;
}

/** The hash of a deck link, for the Share button. */
export function deckLinkHash(deck: UnsavedDeck): string {
  return deckRouteHash({ routeName: "deckLink", deckLinkQuery: deckLinkQuery(deck) });
}

/** The header tab a route belongs to: deck pages are Practice's; others their own name. */
export function tabOfRoute(route: SiteRoute): SiteRoute["routeName"] {
  return DECK_ROUTE_NAMES.has(route.routeName) ? "practice" : route.routeName;
}
