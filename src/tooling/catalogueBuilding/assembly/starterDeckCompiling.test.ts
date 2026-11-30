/** Tests for starterDeckCompiling.ts. */
import { readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { readStarterDecksFile, starterDeckProblems } from "./starterDeckCompiling.js";

const PUBLISHED = new Set(["a", "b", "c"]);

function documentWith(starterDecks: unknown[]): unknown {
  return { formatVersion: 1, starterDecks };
}

const DECK = { starterDeckSlug: "one", name: "One", description: "A line.", reactionSlugs: ["a"] };

describe("starterDeckProblems", () => {
  test("a valid file has none", () => {
    expect(starterDeckProblems(documentWith([DECK]), PUBLISHED)).toEqual([]);
  });

  test("schema violations, with where they are", () => {
    const problems = starterDeckProblems(documentWith([{ ...DECK, name: "" }]), PUBLISHED);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("/starterDecks/0/name");
  });

  test("a reaction that is not published", () => {
    const deck = { ...DECK, reactionSlugs: ["a", "zzz"] };
    expect(starterDeckProblems(documentWith([deck]), PUBLISHED)).toEqual([
      "starter deck one: zzz is not a published reaction",
    ]);
  });

  test("two decks with the same slug", () => {
    expect(starterDeckProblems(documentWith([DECK, DECK]), PUBLISHED)).toEqual([
      "starter deck one: the slug is used twice",
    ]);
  });
});

describe("readStarterDecksFile", () => {
  test("a missing file refuses the build", () => {
    expect(() => readStarterDecksFile("no/such/file.json", PUBLISHED)).toThrow(
      expect.objectContaining({ errorCode: "starter-decks-not-valid" }),
    );
  });

  test("the example file reads against the example reactions", () => {
    const exampleSlugs = new Set(
      readdirSync("fixtures/reactions").map((fileName) => fileName.replace(/\.json$/, "")),
    );
    const decks = readStarterDecksFile("fixtures/starter_decks/starterDecks.json", exampleSlugs);
    expect(decks.map((deck) => deck.starterDeckSlug)).toEqual(["first-mechanisms"]);
  });

  test("the live file names only published reactions", () => {
    const publishedSlugs = new Set(readdirSync("content/published"));
    expect(
      readStarterDecksFile("content/starterDecks.json", publishedSlugs).length,
    ).toBeGreaterThan(0);
  });
});
