/** Tests for deckView.ts. */
import { expect, test } from "vitest";
import type { DeckProgress } from "../../customDecks/deckProgress.js";
import {
  deckBreadcrumbText,
  deckLinkHash,
  deckProgressText,
  masteredShare,
  practiseNextVerb,
  tabOfRoute,
} from "./deckView.js";

function progressOf(
  masteredCount: number,
  practisedCount: number,
  reactionCount = 12,
): DeckProgress {
  return {
    reactionCount,
    masteredCount,
    practisedCount,
    reactionMarks: [],
    missingSlugs: [],
    practiseNextSlug: null,
    isAllMastered: false,
  };
}

test("the progress line", () => {
  expect(deckProgressText(progressOf(7, 9))).toBe("7 of 12 mastered · 9 practised");
  expect(deckProgressText(progressOf(0, 0, 1))).toBe("0 of 1 mastered · 0 practised");
});

test("the bar's share mastered, in percent (0 for an empty deck)", () => {
  expect(masteredShare(progressOf(3, 3, 12))).toBe(25);
  expect(masteredShare(progressOf(0, 0, 0))).toBe(0);
});

test("Start before any reaction is practised, then Practise next", () => {
  expect(practiseNextVerb(progressOf(0, 0))).toBe("Start");
  expect(practiseNextVerb(progressOf(0, 1))).toBe("Practise next");
});

test("the breadcrumb on the step screen", () => {
  expect(deckBreadcrumbText("CHEM2001 week 5", ["a", "b", "c"], "b")).toBe(
    "CHEM2001 week 5 · 2 of 3",
  );
});

test("a deck's link hash", () => {
  expect(deckLinkHash({ name: "Week 5", reactionSlugs: ["a", "b"] })).toBe(
    "#/practice/deck?name=Week+5&r=a,b",
  );
});

test("deck pages mark the Practice tab; other routes their own", () => {
  expect(tabOfRoute({ routeName: "decks" })).toBe("practice");
  expect(tabOfRoute({ routeName: "deckPlay", deckId: "abcdef12", reactionSlug: "a" })).toBe(
    "practice",
  );
  expect(tabOfRoute({ routeName: "review" })).toBe("review");
  expect(tabOfRoute({ routeName: "play", reactionVersionRef: "a@1" })).toBe("play");
});
