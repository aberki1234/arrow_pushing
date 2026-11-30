/** Tests for deckEditing.ts. */
import { describe, expect, test } from "vitest";
import { emptyProgress, type LearnerProgress } from "../learnerProgress/learnerProgress.js";
import {
  MAXIMUM_DECK_NAME_LENGTH,
  MAXIMUM_DECK_REACTIONS,
  deckNameOf,
  deckOf,
  newDeckId,
  withDeckDeleted,
  withDeckRenamed,
  withNewDeck,
  withReactionMoved,
  withReactionRemoved,
  withReactionsAdded,
} from "./deckEditing.js";

const MADE_AT = "2026-11-30T10:00:00.000Z";
const CHANGED_AT = "2026-11-30T11:00:00.000Z";

function withOneDeck(reactionSlugs: readonly string[] = ["a", "b", "c"]): LearnerProgress {
  return withNewDeck(emptyProgress(), {
    deckId: "deck01",
    name: "Week 5",
    reactionSlugs,
    madeAt: MADE_AT,
  });
}

describe("newDeckId", () => {
  test("eight lowercase letters and digits drawn from the random source", () => {
    expect(newDeckId(() => 0)).toBe("aaaaaaaa");
    expect(newDeckId(() => 0.999)).toMatch(/^[a-z0-9]{8}$/);
  });
});

describe("deckNameOf", () => {
  test("trims and squeezes spaces; an empty name becomes New deck", () => {
    expect(deckNameOf("  CHEM2001   week 5 ")).toBe("CHEM2001 week 5");
    expect(deckNameOf("   ")).toBe("New deck");
  });

  test("cuts a long name to the maximum length", () => {
    expect(deckNameOf("x".repeat(200))).toHaveLength(MAXIMUM_DECK_NAME_LENGTH);
  });
});

describe("withNewDeck", () => {
  test("adds the deck at the end with both times set", () => {
    const progress = withOneDeck();
    expect(progress.decks).toEqual([
      {
        deckId: "deck01",
        name: "Week 5",
        reactionSlugs: ["a", "b", "c"],
        createdAt: MADE_AT,
        updatedAt: MADE_AT,
      },
    ]);
    expect(deckOf(progress, "deck01")?.name).toBe("Week 5");
    expect(deckOf(progress, "nope")).toBeUndefined();
  });

  test("drops repeated slugs and keeps at most the maximum", () => {
    const many = Array.from({ length: 70 }, (unusedEntry, index) => `r${String(index)}`);
    const progress = withOneDeck(["a", "a", ...many]);
    const slugs = deckOf(progress, "deck01")?.reactionSlugs ?? [];
    expect(slugs).toHaveLength(MAXIMUM_DECK_REACTIONS);
    expect(slugs.slice(0, 2)).toEqual(["a", "r0"]);
  });

  test("leaves other progress alone", () => {
    expect(withOneDeck().runs).toEqual([]);
  });
});

describe("changing a deck", () => {
  test("adding appends new slugs only, up to the maximum, and stamps updatedAt", () => {
    const progress = withReactionsAdded(withOneDeck(), "deck01", ["b", "d", "e"], CHANGED_AT);
    const deck = deckOf(progress, "deck01");
    expect(deck?.reactionSlugs).toEqual(["a", "b", "c", "d", "e"]);
    expect(deck?.updatedAt).toBe(CHANGED_AT);
    expect(deck?.createdAt).toBe(MADE_AT);
  });

  test("adding to a full deck adds nothing", () => {
    const full = Array.from(
      { length: MAXIMUM_DECK_REACTIONS },
      (unusedEntry, index) => `r${String(index)}`,
    );
    const progress = withReactionsAdded(withOneDeck(full), "deck01", ["extra"], CHANGED_AT);
    expect(deckOf(progress, "deck01")?.reactionSlugs).not.toContain("extra");
  });

  test("removing, renaming and moving", () => {
    let progress = withReactionRemoved(withOneDeck(), "deck01", "b", CHANGED_AT);
    expect(deckOf(progress, "deck01")?.reactionSlugs).toEqual(["a", "c"]);
    progress = withDeckRenamed(progress, "deck01", "  Exam  ", CHANGED_AT);
    expect(deckOf(progress, "deck01")?.name).toBe("Exam");
    progress = withReactionMoved(progress, "deck01", "c", -1, CHANGED_AT);
    expect(deckOf(progress, "deck01")?.reactionSlugs).toEqual(["c", "a"]);
  });

  test("moving past either end changes nothing", () => {
    const progress = withOneDeck();
    expect(withReactionMoved(progress, "deck01", "a", -1, CHANGED_AT)).toBe(progress);
    expect(withReactionMoved(progress, "deck01", "c", 1, CHANGED_AT)).toBe(progress);
  });

  test("an unknown deck changes nothing", () => {
    const progress = withOneDeck();
    expect(withReactionsAdded(progress, "nope", ["d"], CHANGED_AT)).toBe(progress);
    expect(withReactionRemoved(progress, "nope", "a", CHANGED_AT)).toBe(progress);
    expect(withDeckRenamed(progress, "nope", "x", CHANGED_AT)).toBe(progress);
  });

  test("deleting removes only that deck", () => {
    const two = withNewDeck(withOneDeck(), {
      deckId: "deck02",
      name: "Other",
      reactionSlugs: [],
      madeAt: MADE_AT,
    });
    expect(withDeckDeleted(two, "deck01").decks?.map((deck) => deck.deckId)).toEqual(["deck02"]);
  });
});
