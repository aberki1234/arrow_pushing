/** Tests for masterHiding.ts: Master's reactions hidden until their week. */
import { describe, expect, test } from "vitest";
import type { Catalogue, CatalogueEntry, CatalogueMasterChallenge } from "./catalogueReading.js";
import { masterHiddenReactionSlugs, withoutHiddenMasterReactions } from "./masterHiding.js";

function challenge(
  challengeSlug: string,
  reactionSlugs: readonly string[],
): CatalogueMasterChallenge {
  return {
    challengeSlug,
    title: challengeSlug,
    goal: "A goal.",
    steps: reactionSlugs.map((reactionSlug) => ({ reactionSlug })),
    debrief: "Done.",
  };
}

function entry(reactionSlug: string): CatalogueEntry {
  return {
    reactionSlug,
    latestReactionVersion: 1,
    reactionVersionToContentHash: { "1": "0".repeat(64) },
    title: reactionSlug,
    subtitle: null,
    reactionClasses: ["substitution"],
    difficultyTier: 1,
    dailyPuzzleEligible: true,
  };
}

// Week of 2026-11-29 frozen; 2026-12-06 and 2026-12-13 projected from the unshown order.
const CATALOGUE: Catalogue = {
  formatVersion: 1,
  builtAt: "2026-12-01T10:00:00Z",
  reactions: ["shown", "next", "shared", "later", "daily-one", "ordinary"].map(entry),
  dateToDailyReactionVersionRef: { "2026-12-01": "daily-one@1" },
  masterChallenges: [
    challenge("first", ["shown", "shared"]),
    challenge("second", ["next", "shared"]),
    challenge("third", ["later", "daily-one"]),
  ],
  weekStartToMasterChallengeSlug: { "2026-11-29": "first" },
  unshownMasterChallengeSlugs: ["second", "third"],
};

describe("masterHiddenReactionSlugs", () => {
  test("hides the reactions of weeks not started, but not those of a shown challenge", () => {
    expect(masterHiddenReactionSlugs(CATALOGUE, "2026-11-29")).toEqual(
      new Set(["next", "later", "daily-one"]),
    );
  });

  test("a projected week that has started shows its reactions without a new build", () => {
    expect(masterHiddenReactionSlugs(CATALOGUE, "2026-12-06")).toEqual(
      new Set(["later", "daily-one"]),
    );
    expect(masterHiddenReactionSlugs(CATALOGUE, "2026-12-13")).toEqual(new Set());
  });

  test("before Master opens every queued reaction is hidden; none without Master", () => {
    expect(masterHiddenReactionSlugs(CATALOGUE, "2026-11-22")).toEqual(
      new Set(["shown", "shared", "next", "later", "daily-one"]),
    );
    expect(masterHiddenReactionSlugs({}, "2026-11-29")).toEqual(new Set());
  });
});

test("the catalogue without hidden reactions keeps the daily calendar's reactions", () => {
  const visible = withoutHiddenMasterReactions(CATALOGUE, "2026-11-29");
  expect(visible.reactions.map((reaction) => reaction.reactionSlug)).toEqual([
    "shown",
    "shared",
    "daily-one",
    "ordinary",
  ]);
  expect(visible.masterChallenges).toEqual(CATALOGUE.masterChallenges);
});
