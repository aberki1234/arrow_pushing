/** Tests for deckProgress.ts. */
import { describe, expect, test } from "vitest";
import { deckProgressOf, nextInDeck } from "./deckProgress.js";

const IN_CATALOGUE = new Set(["a", "b", "c", "d"]);

function masteryOf(slugToPercent: Record<string, number>): Map<string, { masteryPercent: number }> {
  return new Map(
    Object.entries(slugToPercent).map(([slug, masteryPercent]) => [slug, { masteryPercent }]),
  );
}

describe("deckProgressOf", () => {
  test("counts mastered and practised among the reactions still in the catalogue", () => {
    const progress = deckProgressOf(
      ["a", "gone", "b", "c", "d"],
      IN_CATALOGUE,
      masteryOf({ a: 100, b: 40, gone: 100 }),
    );
    expect(progress.reactionCount).toBe(4);
    expect(progress.masteredCount).toBe(1);
    expect(progress.practisedCount).toBe(2);
    expect(progress.missingSlugs).toEqual(["gone"]);
    expect(progress.practiseNextSlug).toBe("b");
    expect(progress.isAllMastered).toBe(false);
  });

  test("each reaction's mark, in deck order", () => {
    const progress = deckProgressOf(["b", "gone", "a"], IN_CATALOGUE, masteryOf({ a: 100 }));
    expect(progress.reactionMarks).toEqual([
      { reactionSlug: "b", isInCatalogue: true, masteryPercent: null },
      { reactionSlug: "gone", isInCatalogue: false, masteryPercent: null },
      { reactionSlug: "a", isInCatalogue: true, masteryPercent: 100 },
    ]);
  });

  test("a fully mastered deck has no reaction to practise next", () => {
    const progress = deckProgressOf(["a", "b"], IN_CATALOGUE, masteryOf({ a: 100, b: 100 }));
    expect(progress.practiseNextSlug).toBeNull();
    expect(progress.isAllMastered).toBe(true);
  });

  test("an empty deck is not mastered", () => {
    const progress = deckProgressOf([], IN_CATALOGUE, masteryOf({}));
    expect(progress.isAllMastered).toBe(false);
    expect(progress.practiseNextSlug).toBeNull();
  });
});

describe("nextInDeck", () => {
  const deck = ["a", "b", "c", "d"];

  test("the next reaction after this one that is not mastered", () => {
    expect(nextInDeck(deck, "a", IN_CATALOGUE, masteryOf({ b: 100 }))).toBe("c");
  });

  test("wraps round to the start", () => {
    expect(nextInDeck(deck, "d", IN_CATALOGUE, masteryOf({}))).toBe("a");
  });

  test("never the current reaction, and null when all the others are mastered", () => {
    const mastery = masteryOf({ a: 100, b: 100, d: 100 });
    expect(nextInDeck(deck, "c", IN_CATALOGUE, mastery)).toBeNull();
  });

  test("skips reactions no longer in the catalogue", () => {
    expect(nextInDeck(["a", "gone", "b"], "a", IN_CATALOGUE, masteryOf({}))).toBe("b");
  });

  test("a reaction not in the deck starts from the beginning", () => {
    expect(nextInDeck(deck, "zzz", IN_CATALOGUE, masteryOf({ a: 100 }))).toBe("b");
  });
});
