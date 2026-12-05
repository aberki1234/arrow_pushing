// @vitest-environment jsdom
/**
 * Component tests for the deck pages (SPEC §5, "Decks"): My decks with its starter decks, a saved
 * deck's page and its editing, and a deck opened from a link. The logic itself is tested in
 * src/learner/customDecks/.
 */
import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
import { withNewDeck } from "../../customDecks/deckEditing.js";
import {
  PROGRESS_STORAGE_KEY,
  emptyProgress,
  readProgress,
  withRun,
  writeProgress,
} from "../../learnerProgress/learnerProgress.js";
import { runOf, stepOf } from "../../../testSupport/progressExamples.js";
import { exampleLearnCatalogue } from "../../../testSupport/trackEdits.js";
import { browserStorage } from "../io/browserStorage.js";
import DeckPage from "./DeckPage.svelte";
import DecksPage from "./DecksPage.svelte";
import UnsavedDeckPage from "./UnsavedDeckPage.svelte";

const FIRST = "sn2-hydroxide-bromomethane";
const SECOND = "aldol-addition-base";

function catalogueWithStarterDeck(): Catalogue {
  return {
    ...exampleLearnCatalogue(),
    starterDecks: [
      {
        starterDeckSlug: "first-mechanisms",
        name: "First mechanisms",
        description: "Two short reactions.",
        reactionSlugs: [FIRST, SECOND],
      },
    ],
  };
}

function saveOneDeck(): void {
  let progress = withNewDeck(emptyProgress(), {
    deckId: "deck0001",
    name: "Week 5",
    reactionSlugs: [FIRST, SECOND, "gone-reaction"],
    madeAt: "2026-11-30T10:00:00.000Z",
  });
  progress = withRun(progress, runOf(`${FIRST}@1`, "2026-11-30T11:00:00Z", [stepOf("firstTry")]));
  writeProgress(browserStorage, progress);
}

beforeEach(() => {
  browserStorage.removeItem(PROGRESS_STORAGE_KEY);
  window.location.hash = "";
});

test("My decks with none saved explains decks and lists the starter decks", () => {
  render(DecksPage, { props: { catalogue: catalogueWithStarterDeck() } });
  expect(screen.getByText(/No decks yet/)).toBeTruthy();
  const starters = screen.getByRole("list", { name: "Starter decks" });
  expect(within(starters).getByText("First mechanisms")).toBeTruthy();
  expect(within(starters).getByText("0 of 2 mastered · 0 practised")).toBeTruthy();
});

test("a saved deck shows its progress line and Practise next on My decks", () => {
  saveOneDeck();
  render(DecksPage, { props: { catalogue: catalogueWithStarterDeck() } });
  const yours = screen.getByRole("list", { name: "Your decks" });
  expect(within(yours).getByText("1 of 2 mastered · 1 practised")).toBeTruthy();
  expect(within(yours).getByRole("link", { name: /^Practise next:/ })).toBeTruthy();
});

test("starting a starter deck saves it and plays its first reaction from it", async () => {
  render(DecksPage, { props: { catalogue: catalogueWithStarterDeck() } });
  await fireEvent.click(screen.getByRole("link", { name: /^Start:/ }));
  const decks = readProgress(browserStorage).decks ?? [];
  expect(decks.map((deck) => deck.name)).toEqual(["First mechanisms"]);
  expect(window.location.hash).toBe(`#/practice/deck/${decks[0]?.deckId ?? ""}/${FIRST}`);
});

test("a deck page lists its reactions, marks the missing one and can remove one", async () => {
  saveOneDeck();
  render(DeckPage, {
    props: { catalogue: catalogueWithStarterDeck(), deckId: "deck0001", addingQuery: null },
  });
  expect(screen.getByText("· 1 no longer on the site")).toBeTruthy();
  expect(screen.getByText("gone-reaction: no longer on the site")).toBeTruthy();
  const items = within(screen.getByRole("list", { name: "Reactions in this deck" })).getAllByRole(
    "listitem",
  );
  expect(items).toHaveLength(3);
  expect(within(items[1] as HTMLElement).getByText("Next up")).toBeTruthy();
  await fireEvent.click(within(items[2] as HTMLElement).getByText("Remove from deck"));
  expect(readProgress(browserStorage).decks?.[0]?.reactionSlugs).toEqual([FIRST, SECOND]);
});

test("an unknown deck id says the deck was not found", () => {
  render(DeckPage, {
    props: { catalogue: catalogueWithStarterDeck(), deckId: "nodeck00", addingQuery: null },
  });
  expect(screen.getByText("Deck not found")).toBeTruthy();
});

test("a deck from a link says Shared with you; starting a reaction saves it", async () => {
  render(UnsavedDeckPage, {
    props: {
      catalogue: catalogueWithStarterDeck(),
      unsavedDeck: { name: "From a friend", reactionSlugs: [SECOND, FIRST] },
    },
  });
  expect(screen.getByText("Shared with you.")).toBeTruthy();
  await fireEvent.click(screen.getByRole("link", { name: /^Start:/ }));
  expect(readProgress(browserStorage).decks?.map((deck) => deck.reactionSlugs)).toEqual([
    [SECOND, FIRST],
  ]);
});

test("a link with no valid reaction is empty or broken", () => {
  render(UnsavedDeckPage, { props: { catalogue: catalogueWithStarterDeck(), unsavedDeck: null } });
  expect(screen.getByText("This deck link is empty or broken")).toBeTruthy();
});

test("Start here's suggestion is outlined, labelled and scrolled to, with its line", async () => {
  const scrolled: Element[] = [];
  Element.prototype.scrollIntoView = function (this: Element): void {
    scrolled.push(this);
  };
  const catalogue: Catalogue = {
    ...catalogueWithStarterDeck(),
    startHere: {
      tutorialReactionSlug: FIRST,
      levels: [
        {
          startHereLevelSlug: "starting-out",
          name: "Starting out",
          description: "First year.",
          suggestedStarterDeckSlug: "first-mechanisms",
          suggestedTrackSlug: "first-mechanisms",
        },
      ],
    },
  };
  render(DecksPage, { props: { catalogue, suggestedStarterDeckSlug: "first-mechanisms" } });
  const card = screen.getByText("Suggested for you").closest("li");
  expect(card?.classList.contains("suggested")).toBe(true);
  expect(within(card as HTMLElement).getByText("First mechanisms")).toBeTruthy();
  expect(screen.getByText(/Suggested for starting out: First mechanisms/)).toBeTruthy();
  expect(screen.getByRole("link", { name: /track in Learn/ }).getAttribute("href")).toBe(
    "#/learn?suggested=first-mechanisms",
  );
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(scrolled).toContain(card);
});

test("without a suggestion nothing is marked", () => {
  render(DecksPage, { props: { catalogue: catalogueWithStarterDeck() } });
  expect(screen.queryByText("Suggested for you")).toBeNull();
});

test("My decks has the quiet New here link", () => {
  render(DecksPage, { props: { catalogue: catalogueWithStarterDeck() } });
  expect(screen.getByRole("link", { name: "New here? How to tap" })).toBeTruthy();
});
