/** Tests for startHereCompiling.ts. */
import { readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { readStartHereFile, startHereProblems } from "./startHereCompiling.js";

const KNOWN = {
  publishedReactionSlugs: new Set(["tut", "a", "b", "c"]),
  starterDeckSlugs: new Set(["deck"]),
  trackSlugs: new Set(["track"]),
};

const LEVEL = {
  startHereLevelSlug: "starting-out",
  name: "Starting out",
  description: "First year.",
  suggestedStarterDeckSlug: "deck",
  suggestedTrackSlug: "track",
};

function documentWith(levels: unknown[], tutorialReactionSlug = "tut"): unknown {
  return { formatVersion: 1, tutorialReactionSlug, levels };
}

describe("startHereProblems", () => {
  test("a valid file has none", () => {
    expect(startHereProblems(documentWith([LEVEL]), KNOWN)).toEqual([]);
  });

  test("schema violations, with where they are", () => {
    const problems = startHereProblems(documentWith([{ ...LEVEL, name: "" }]), KNOWN);
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("/levels/0/name");
  });

  test("a tutorial reaction that is not published", () => {
    expect(startHereProblems(documentWith([LEVEL], "zzz"), KNOWN)).toEqual([
      "the tutorial: zzz is not a published reaction",
    ]);
  });

  test("a suggested starter deck or track that does not exist", () => {
    const level = { ...LEVEL, suggestedStarterDeckSlug: "nope", suggestedTrackSlug: "gone" };
    expect(startHereProblems(documentWith([level]), KNOWN)).toEqual([
      "level starting-out: nope is not a starter deck",
      "level starting-out: gone is not a track",
    ]);
  });

  test("two levels with the same slug", () => {
    expect(startHereProblems(documentWith([LEVEL, LEVEL]), KNOWN)).toEqual([
      "level starting-out: the slug is used twice",
    ]);
  });
});

describe("readStartHereFile", () => {
  test("a missing file refuses the build", () => {
    expect(() => readStartHereFile("no/such/file.json", KNOWN)).toThrow(
      expect.objectContaining({ errorCode: "start-here-not-valid" }),
    );
  });

  test("a file with a problem refuses the build, naming the first", () => {
    expect(() =>
      readStartHereFile("fixtures/start_here/startHere.json", { ...KNOWN, trackSlugs: new Set() }),
    ).toThrow(expect.objectContaining({ errorCode: "start-here-not-valid" }));
  });

  test("the example file reads against the example reactions, deck and track", () => {
    const startHere = readStartHereFile("fixtures/start_here/startHere.json", {
      publishedReactionSlugs: new Set(
        readdirSync("fixtures/reactions").map((fileName) => fileName.replace(/\.json$/, "")),
      ),
      starterDeckSlugs: new Set(["first-mechanisms"]),
      trackSlugs: new Set(["first-mechanisms"]),
    });
    expect(startHere.tutorialReactionSlug).toBe("sn2-hydroxide-bromomethane");
    expect(startHere.levels.map((level) => level.startHereLevelSlug)).toEqual(["starting-out"]);
  });

  test("the live file names only published reactions, starter decks and tracks", () => {
    const trackSlugs = new Set(
      readdirSync("content/tracks")
        .filter((fileName) => fileName.endsWith(".json"))
        .map((fileName) => fileName.replace(/\.json$/, "")),
    );
    const startHere = readStartHereFile("content/startHere.json", {
      publishedReactionSlugs: new Set(readdirSync("content/published")),
      starterDeckSlugs: new Set([
        "substitution-or-elimination",
        "enolates-in-one-week",
        "named-reactions-for-finals",
        "pericyclic-warm-up",
      ]),
      trackSlugs,
    });
    expect(startHere.levels.map((level) => level.startHereLevelSlug)).toEqual([
      "starting-out",
      "second-year",
      "final-year",
    ]);
  });
});
