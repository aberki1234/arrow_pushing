/**
 * The learner site's routes, kept in the URL hash so the site works from any static host:
 *   #/                                  home
 *   #/daily                             today's daily puzzle
 *   #/practice[?type=…&difficulty=…&status=…&search=…]   the practice list and its filters
 *   #/progress                          the learner's progress
 *   #/review                            Review: past mistakes on a spaced schedule (SPEC §1)
 *   #/about                             the source code, the licences and the credits
 *   #/play/<slug>@<version>             play a reaction version in practice mode
 *   #/learn[/<track>[/<problem set>[/<reaction slug>]]]   the Learn tracks, a track, a problem
 *                                       set, and its latest version played from that problem set
 *   #/practice/decks[?suggested=<starterDeckSlug>]   My decks (SPEC §5, "Decks"), with Start
 *                                       here's suggestion marked (SPEC §5, "Start here")
 *   #/practice/deck/<deckId>[?add[&<filters>]]   a deck; with ?add, the library in adding mode
 *   #/practice/deck/<deckId>/<slug>     a reaction's latest version played from a deck
 *   #/practice/deck?name=…&r=…          a deck link
 *   #/practice/starter/<starterDeckSlug>   a starter deck
 *   #/learn?suggested=<trackSlug>       the Learn tracks with Start here's suggestion marked
 *   #/start/tutorial, #/start/level     Start here's tutorial and level choice
 * Anything else is home.
 */

/** The deck routes (SPEC §5, "Decks"), all under Practice. */
export type DeckRoute =
  | {
      readonly routeName: "decks";
      /** Start here's suggestion, outlined and scrolled to (absent: none). */
      readonly suggestedStarterDeckSlug?: string;
    }
  | {
      readonly routeName: "deck";
      readonly deckId: string;
      /** null: the deck page; otherwise adding mode, with the library's filter query. */
      readonly addingQuery: string | null;
    }
  | { readonly routeName: "deckPlay"; readonly deckId: string; readonly reactionSlug: string }
  | { readonly routeName: "deckLink"; readonly deckLinkQuery: string }
  | { readonly routeName: "starterDeck"; readonly starterDeckSlug: string };

export type SiteRoute =
  | DeckRoute
  | { readonly routeName: "home" }
  | { readonly routeName: "daily" }
  | { readonly routeName: "progress" }
  | { readonly routeName: "review" }
  | { readonly routeName: "about" }
  | { readonly routeName: "startTutorial" }
  | { readonly routeName: "startLevel" }
  | { readonly routeName: "practice"; readonly practiceQuery: string }
  | { readonly routeName: "play"; readonly reactionVersionRef: string }
  | {
      readonly routeName: "learn";
      /** null: the list of tracks. */
      readonly trackSlug: string | null;
      /** null: the track's page. */
      readonly problemSetSlug: string | null;
      /** null: the problem set's page; otherwise its latest version is played. */
      readonly reactionSlug: string | null;
      /** On the list of tracks only: Start here's suggestion, marked (absent: none). */
      readonly suggestedTrackSlug?: string;
    };

const DAILY_HASH = "#/daily";
const PROGRESS_HASH = "#/progress";
const REVIEW_HASH = "#/review";
const ABOUT_HASH = "#/about";
const PRACTICE_HASH = "#/practice";
const PLAY_HASH_PATTERN = /^#\/play\/([a-z0-9]+(?:-[a-z0-9]+)*@[1-9][0-9]*)$/;
const LEARN_HASH = "#/learn";
// Up to three slugs after #/learn: a track, a problem set and a reaction.
const LEARN_HASH_PATTERN = /^#\/learn((?:\/[a-z0-9]+(?:-[a-z0-9]+)*){0,3})$/;

const DECKS_HASH = "#/practice/decks";
const DECK_HASH = "#/practice/deck";
const STARTER_DECK_HASH = "#/practice/starter";
const SLUG = "[a-z0-9]+(?:-[a-z0-9]+)*";
const DECK_HASH_PATTERN = new RegExp(`^#/practice/deck/([a-z0-9]{6,12})(?:/(${SLUG})|\\?(.*))?$`);
const SUGGESTED_MARK = "?suggested=";
const SUGGESTED_DECKS_HASH_PATTERN = new RegExp(`^#/practice/decks\\?suggested=(${SLUG})$`);
const SUGGESTED_LEARN_HASH_PATTERN = new RegExp(`^#/learn\\?suggested=(${SLUG})$`);
const START_HERE_HASH_TO_ROUTE: Readonly<Record<string, SiteRoute>> = {
  "#/start/tutorial": { routeName: "startTutorial" },
  "#/start/level": { routeName: "startLevel" },
};
const STARTER_DECK_HASH_PATTERN = new RegExp(`^#/practice/starter/(${SLUG})$`);
const ADDING_MARK = "add";

/** The adding query of a deck page's query ("add&type=x" -> "type=x"), or null if not adding. */
function addingQueryOf(deckQuery: string): string | null {
  const [mark, ...rest] = deckQuery.split("&");
  return mark === ADDING_MARK ? rest.join("&") : null;
}

/** The deck route of a hash, or null if it is not one. */
function parsedDeckRoute(locationHash: string): DeckRoute | null {
  if (locationHash === DECKS_HASH) {
    return { routeName: "decks" };
  }
  const suggestedMatch = SUGGESTED_DECKS_HASH_PATTERN.exec(locationHash);
  if (suggestedMatch?.[1] !== undefined) {
    return { routeName: "decks", suggestedStarterDeckSlug: suggestedMatch[1] };
  }
  if (locationHash.startsWith(`${DECK_HASH}?`)) {
    return { routeName: "deckLink", deckLinkQuery: locationHash.slice(DECK_HASH.length + 1) };
  }
  const starterMatch = STARTER_DECK_HASH_PATTERN.exec(locationHash);
  if (starterMatch?.[1] !== undefined) {
    return { routeName: "starterDeck", starterDeckSlug: starterMatch[1] };
  }
  const deckMatch = DECK_HASH_PATTERN.exec(locationHash);
  const [, deckId, reactionSlug, deckQuery] = deckMatch ?? [];
  if (deckId === undefined) {
    return null;
  }
  return reactionSlug === undefined
    ? { routeName: "deck", deckId, addingQuery: addingQueryOf(deckQuery ?? "") }
    : { routeName: "deckPlay", deckId, reactionSlug };
}

/** The hash of a deck route. */
export function deckRouteHash(route: DeckRoute): string {
  switch (route.routeName) {
    case "decks":
      return route.suggestedStarterDeckSlug === undefined
        ? DECKS_HASH
        : `${DECKS_HASH}${SUGGESTED_MARK}${route.suggestedStarterDeckSlug}`;
    case "deck":
      if (route.addingQuery === null) {
        return `${DECK_HASH}/${route.deckId}`;
      }
      return [`${DECK_HASH}/${route.deckId}?${ADDING_MARK}`, route.addingQuery]
        .filter((part) => part !== "")
        .join("&");
    case "deckPlay":
      return `${DECK_HASH}/${route.deckId}/${route.reactionSlug}`;
    case "deckLink":
      return `${DECK_HASH}?${route.deckLinkQuery}`;
    case "starterDeck":
      return `${STARTER_DECK_HASH}/${route.starterDeckSlug}`;
  }
}

/** The Learn route of a hash, or null if it is not one. */
function parsedLearnRoute(locationHash: string): SiteRoute | null {
  const suggestedMatch = SUGGESTED_LEARN_HASH_PATTERN.exec(locationHash);
  if (suggestedMatch?.[1] !== undefined) {
    return {
      routeName: "learn",
      trackSlug: null,
      problemSetSlug: null,
      reactionSlug: null,
      suggestedTrackSlug: suggestedMatch[1],
    };
  }
  const learnMatch = LEARN_HASH_PATTERN.exec(locationHash);
  if (learnMatch === null) {
    return null;
  }
  const [trackSlug = null, problemSetSlug = null, reactionSlug = null] = (learnMatch[1] ?? "")
    .split("/")
    .slice(1);
  return { routeName: "learn", trackSlug, problemSetSlug, reactionSlug };
}

export function parseSiteRoute(locationHash: string): SiteRoute {
  if (locationHash === DAILY_HASH) {
    return { routeName: "daily" };
  }
  if (locationHash === PROGRESS_HASH) {
    return { routeName: "progress" };
  }
  if (locationHash === REVIEW_HASH) {
    return { routeName: "review" };
  }
  if (locationHash === ABOUT_HASH) {
    return { routeName: "about" };
  }
  const startHereRoute = START_HERE_HASH_TO_ROUTE[locationHash];
  if (startHereRoute !== undefined) {
    return startHereRoute;
  }
  if (locationHash === PRACTICE_HASH || locationHash.startsWith(`${PRACTICE_HASH}?`)) {
    return { routeName: "practice", practiceQuery: locationHash.slice(PRACTICE_HASH.length + 1) };
  }
  const learnOrDeckRoute = parsedLearnRoute(locationHash) ?? parsedDeckRoute(locationHash);
  if (learnOrDeckRoute !== null) {
    return learnOrDeckRoute;
  }
  const playMatch = PLAY_HASH_PATTERN.exec(locationHash);
  return playMatch?.[1] === undefined
    ? { routeName: "home" }
    : { routeName: "play", reactionVersionRef: playMatch[1] };
}

function learnRouteHash(route: Extract<SiteRoute, { routeName: "learn" }>): string {
  if (route.suggestedTrackSlug !== undefined) {
    return `${LEARN_HASH}${SUGGESTED_MARK}${route.suggestedTrackSlug}`;
  }
  return [LEARN_HASH, route.trackSlug, route.problemSetSlug, route.reactionSlug]
    .filter((part) => part !== null)
    .join("/");
}

export function siteRouteHash(route: SiteRoute): string {
  switch (route.routeName) {
    case "play":
      return `#/play/${route.reactionVersionRef}`;
    case "daily":
      return DAILY_HASH;
    case "progress":
      return PROGRESS_HASH;
    case "review":
      return REVIEW_HASH;
    case "about":
      return ABOUT_HASH;
    case "practice":
      return route.practiceQuery === "" ? PRACTICE_HASH : `${PRACTICE_HASH}?${route.practiceQuery}`;
    case "startTutorial":
      return "#/start/tutorial";
    case "startLevel":
      return "#/start/level";
    case "learn":
      return learnRouteHash(route);
    case "home":
      return "#/";
    default:
      return deckRouteHash(route);
  }
}
