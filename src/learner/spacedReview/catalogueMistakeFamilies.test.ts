/**
 * Tests for catalogueMistakeFamilies.ts, on a hand-made catalogue: "first-reaction" maps two
 * misconceptions to a retested family and one to a family that is not retested.
 */
import { expect, it } from "vitest";
import type { Catalogue, CatalogueEntry } from "../../core/catalogue/catalogueReading.js";
import {
  beatenMistakeFamilies,
  mistakeFamilyLookupOf,
  mistakeFamilyOfMisconceptionIn,
} from "./catalogueMistakeFamilies.js";
import type { MechanismFamily, SpacedReviewItem } from "./spacingSchedule.js";

function entryOf(
  reactionSlug: string,
  misconceptionIdToMistakeFamilySlug?: Record<string, string>,
): CatalogueEntry {
  return {
    reactionSlug,
    latestReactionVersion: 1,
    reactionVersionToContentHash: { "1": "0".repeat(64) },
    title: reactionSlug,
    subtitle: null,
    reactionClasses: ["substitution"],
    difficultyTier: 1,
    dailyPuzzleEligible: true,
    ...(misconceptionIdToMistakeFamilySlug === undefined
      ? {}
      : { misconceptionIdToMistakeFamilySlug }),
  };
}

const CATALOGUE: Catalogue = {
  formatVersion: 1,
  builtAt: "2026-12-01T10:00:00Z",
  reactions: [
    entryOf("first-reaction", {
      "oh-leaves": "leaving-group",
      "alkoxide-leaves": "leaving-group",
      "side-path": "side-routes",
    }),
    entryOf("built-before-families"),
  ],
  mistakeFamilies: [
    { mistakeFamilySlug: "leaving-group", name: "Leaving group", rule: "…", retested: true },
    { mistakeFamilySlug: "side-routes", name: "Side routes", rule: "…", retested: false },
  ],
  dateToDailyReactionVersionRef: {},
};

it("gives the retested family of a misconception", () => {
  const lookup = mistakeFamilyLookupOf(CATALOGUE);
  expect(lookup.mistakeFamilyOfMisconception("first-reaction", "oh-leaves")).toBe("leaving-group");
});

it.each([
  {
    caseName: "a family that is not retested",
    reactionSlug: "first-reaction",
    misconceptionId: "side-path",
  },
  {
    caseName: "an unknown misconception",
    reactionSlug: "first-reaction",
    misconceptionId: "unknown",
  },
  {
    caseName: "an entry without the map",
    reactionSlug: "built-before-families",
    misconceptionId: "x",
  },
  {
    caseName: "an unknown reaction",
    reactionSlug: "not-in-catalogue",
    misconceptionId: "oh-leaves",
  },
])("gives no family for $caseName", ({ reactionSlug, misconceptionId }) => {
  expect(
    mistakeFamilyLookupOf(CATALOGUE).mistakeFamilyOfMisconception(reactionSlug, misconceptionId),
  ).toBeNull();
});

it("lists the retested families a reaction serves, once each", () => {
  const lookup = mistakeFamilyLookupOf(CATALOGUE);
  expect(lookup.mistakeFamiliesServedBy("first-reaction")).toEqual(["leaving-group"]);
  expect(lookup.mistakeFamiliesServedBy("built-before-families")).toEqual([]);
});

it("a catalogue without mistake families gives no family at all", () => {
  const withoutFamilies: Catalogue = {
    formatVersion: 1,
    builtAt: CATALOGUE.builtAt,
    reactions: CATALOGUE.reactions,
    dateToDailyReactionVersionRef: {},
  };
  const lookup = mistakeFamilyLookupOf(withoutFamilies);
  expect(lookup.mistakeFamilyOfMisconception("first-reaction", "oh-leaves")).toBeNull();
  expect(lookup.mistakeFamiliesServedBy("first-reaction")).toEqual([]);
});

it("names any family of a misconception, retested or not, for the Progress page", () => {
  const familyOf = mistakeFamilyOfMisconceptionIn(CATALOGUE);
  expect(familyOf("first-reaction", "side-path")?.name).toBe("Side routes");
  expect(familyOf("first-reaction", "unknown")).toBeNull();
});

function retestItem(mechanismFamily: MechanismFamily, retired: boolean): SpacedReviewItem {
  return {
    itemKind: "mistakeRetest",
    itemKey: `mistakeRetest:leaving-group/${mechanismFamily}`,
    reactionSlug: "first-reaction",
    mistakeFamilySlug: "leaving-group",
    mechanismFamily,
    spacingLevel: 4,
    dueDate: "2027-01-25",
    retired,
    lastMistakeDate: "2026-12-01",
  };
}

it("a family is beaten once every retest of it has retired", () => {
  expect(beatenMistakeFamilies([retestItem("polar", true)], CATALOGUE)).toEqual([
    CATALOGUE.mistakeFamilies?.[0],
  ]);
});

it("a family with a retest still running is not beaten", () => {
  const items = [retestItem("polar", true), retestItem("pericyclic", false)];
  expect(beatenMistakeFamilies(items, CATALOGUE)).toEqual([]);
});
