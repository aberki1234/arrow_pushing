/** Tests for startHereSuggestion.ts. */
import { expect, test } from "vitest";
import type { StartHere } from "../../core/startHereFiles/startHereFiles.js";
import { levelChoicesOf, suggestionOf } from "./startHereSuggestion.js";

const START_HERE: StartHere = {
  tutorialReactionSlug: "hydroxide-and-hydronium",
  levels: [
    {
      startHereLevelSlug: "starting-out",
      name: "Starting out",
      description: "First year.",
      suggestedStarterDeckSlug: "substitution-or-elimination",
      suggestedTrackSlug: "curved-arrows",
    },
    {
      startHereLevelSlug: "second-year",
      name: "Second year",
      description: "Enolates and more.",
      suggestedStarterDeckSlug: "enolates-in-one-week",
      suggestedTrackSlug: "enols-and-enolates",
    },
  ],
};
const CATALOGUE = {
  startHere: START_HERE,
  starterDecks: [
    { starterDeckSlug: "enolates-in-one-week", name: "Enolates in one week" },
    { starterDeckSlug: "substitution-or-elimination", name: "Substitution or elimination?" },
  ],
  tracks: [{ trackSlug: "enols-and-enolates", title: "Enols and enolates" }],
};

test("the level choices: each level, then Not sure leading to the first", () => {
  expect(levelChoicesOf(START_HERE)).toEqual([
    {
      name: "Starting out",
      description: "First year.",
      href: "#/practice/decks?suggested=substitution-or-elimination",
    },
    {
      name: "Second year",
      description: "Enolates and more.",
      href: "#/practice/decks?suggested=enolates-in-one-week",
    },
    {
      name: "Not sure",
      description: "Start with the first-year deck",
      href: "#/practice/decks?suggested=substitution-or-elimination",
    },
  ]);
});

test("the suggestion line names the level, the deck and the track in Learn", () => {
  expect(suggestionOf(CATALOGUE, "enolates-in-one-week")).toEqual({
    lineText: "Suggested for second year: Enolates in one week. Prefer a guided path?",
    trackLinkText: "The Enols and enolates track in Learn →",
    trackHref: "#/learn?suggested=enols-and-enolates",
  });
});

test("no track link when the level's track is not in the catalogue", () => {
  expect(suggestionOf(CATALOGUE, "substitution-or-elimination")).toEqual({
    lineText: "Suggested for starting out: Substitution or elimination?",
    trackLinkText: null,
    trackHref: null,
  });
});

test("no suggestion for a deck no level suggests, or without Start here", () => {
  expect(suggestionOf(CATALOGUE, "pericyclic-warm-up")).toBeNull();
  expect(suggestionOf({ starterDecks: CATALOGUE.starterDecks }, "enolates-in-one-week")).toBeNull();
});

test("a deck name ending in a question mark takes no full stop", () => {
  const tracks = [{ trackSlug: "curved-arrows", title: "Curved arrows" }];
  expect(suggestionOf({ ...CATALOGUE, tracks }, "substitution-or-elimination")?.lineText).toBe(
    "Suggested for starting out: Substitution or elimination? Prefer a guided path?",
  );
});
