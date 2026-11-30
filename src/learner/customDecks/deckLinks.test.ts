/** Tests for deckLinks.ts. */
import { describe, expect, test } from "vitest";
import { emptyProgress } from "../learnerProgress/learnerProgress.js";
import { withNewDeck } from "./deckEditing.js";
import { deckLinkQuery, savedDeckMatching, unsavedDeckFromQuery } from "./deckLinks.js";

describe("deckLinkQuery", () => {
  test("the name and the slugs, comma-separated, readable", () => {
    expect(deckLinkQuery({ name: "CHEM2001 week 5", reactionSlugs: ["aldol-addition", "b"] })).toBe(
      "name=CHEM2001+week+5&r=aldol-addition,b",
    );
  });

  test("reads back as the same deck", () => {
    const deck = { name: "Ünïcode & more?", reactionSlugs: ["a", "b-c"] };
    expect(unsavedDeckFromQuery(deckLinkQuery(deck))).toEqual(deck);
  });
});

describe("unsavedDeckFromQuery", () => {
  test("drops malformed and repeated slugs, keeps unknown well-formed ones", () => {
    expect(unsavedDeckFromQuery("name=X&r=a,BAD!,a,,unknown-slug")).toEqual({
      name: "X",
      reactionSlugs: ["a", "unknown-slug"],
    });
  });

  test("tidies the name and cuts it to the maximum", () => {
    expect(unsavedDeckFromQuery(`name=${"y".repeat(100)}&r=a`)?.name).toHaveLength(80);
    expect(unsavedDeckFromQuery("name=++&r=a")?.name).toBe("New deck");
  });

  test("keeps at most 60 reactions", () => {
    const slugs = Array.from({ length: 70 }, (unusedEntry, index) => `r${String(index)}`).join(",");
    expect(unsavedDeckFromQuery(`name=X&r=${slugs}`)?.reactionSlugs).toHaveLength(60);
  });

  test.each([
    ["no reactions", "name=X"],
    ["no valid reaction", "name=X&r=BAD!,,"],
    ["nothing", ""],
  ])("%s: null (empty or broken)", (unusedName, query) => {
    expect(unsavedDeckFromQuery(query)).toBeNull();
  });

  test("a missing name becomes New deck", () => {
    expect(unsavedDeckFromQuery("r=a")?.name).toBe("New deck");
  });
});

describe("savedDeckMatching", () => {
  const progress = withNewDeck(emptyProgress(), {
    deckId: "deck01",
    name: "Week 5",
    reactionSlugs: ["a", "b"],
    madeAt: "2026-11-30T10:00:00.000Z",
  });

  test("a saved deck with the same name and reactions in the same order", () => {
    expect(savedDeckMatching(progress, { name: "Week 5", reactionSlugs: ["a", "b"] })?.deckId).toBe(
      "deck01",
    );
  });

  test("none when the name or the order differs", () => {
    expect(
      savedDeckMatching(progress, { name: "Week 6", reactionSlugs: ["a", "b"] }),
    ).toBeUndefined();
    expect(
      savedDeckMatching(progress, { name: "Week 5", reactionSlugs: ["b", "a"] }),
    ).toBeUndefined();
  });
});
