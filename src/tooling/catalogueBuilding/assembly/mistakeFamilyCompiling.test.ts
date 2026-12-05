/**
 * Tests for mistakeFamilyCompiling.ts and the catalogue it feeds. The example mistake families
 * (fixtures/mistake_families/mistakeFamilies.json) place the example reactions' tags; the SN2
 * example's three misconceptions map by hand (misconception id: tag → family) to:
 *   attack-on-bromine: attack-leaving-group → bond-to-the-electron-poor-atom
 *   bromide-attacks-carbon: leaving-group-as-nucleophile → pick-the-real-nucleophile
 *   bond-electrons-to-carbon: electrons-toward-less-electronegative-atom
 *     → electrons-go-to-the-electronegative-atom
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import type { MistakeFamiliesDocument } from "../../../core/mistakeFamilyFiles/mistakeFamilySchemaViolations.js";
import { exampleReactionFile } from "../../../testSupport/exampleReactionFiles.js";
import { fixturesFolderPath, readFixtureJson } from "../../../testSupport/fixtureFiles.js";
import { newTemporaryFolder } from "../../../testSupport/reactionCopies.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";
import { contentHashOf } from "../naming/staticFileNaming.js";
import { assembleCatalogue, catalogueSchemaViolationPaths } from "./catalogueAssembly.js";
import {
  catalogueMistakeFamiliesOf,
  misconceptionIdToMistakeFamilySlugOf,
  readMistakeFamiliesFile,
  tagToMistakeFamilySlugOf,
} from "./mistakeFamilyCompiling.js";
import type { PublishedVersion } from "./publishedVersions.js";

const EXAMPLE_FAMILIES_PATH = join(
  fixturesFolderPath(),
  "mistake_families",
  "mistakeFamilies.json",
);

function exampleFamilies(): MistakeFamiliesDocument {
  return readFixtureJson("mistake_families/mistakeFamilies.json") as MistakeFamiliesDocument;
}

function sn2Version(): PublishedVersion {
  const reactionDocument = exampleReactionFile("sn2-hydroxide-bromomethane.json");
  return {
    reactionSlug: "sn2-hydroxide-bromomethane",
    reactionVersion: 1,
    reactionDocument,
    contentHash: contentHashOf(reactionDocument),
    sourcePath: "sn2-hydroxide-bromomethane.json",
  };
}

it("maps each tag to the family that lists it", () => {
  const tagToFamily = tagToMistakeFamilySlugOf(exampleFamilies());
  expect(tagToFamily.get("reverse-step")).toBe("undoing-the-last-step");
  expect(tagToFamily.get("not-anti-periplanar")).toBe("substitution-or-elimination");
  expect(tagToFamily.size).toBe(11);
});

it("lists the families without tags, writing out retested", () => {
  const families = catalogueMistakeFamiliesOf(exampleFamilies());
  expect(families).toHaveLength(8);
  expect(families[0]).toEqual({
    mistakeFamilySlug: "electrons-go-to-the-electronegative-atom",
    name: "Electrons go to the more electronegative atom",
    rule:
      "When a bond breaks or a π bond shifts, the pair moves onto the more electronegative " +
      "atom.",
    retested: true,
  });
  expect(families[7]?.retested).toBe(false);
});

it("maps a reaction's misconception ids to families (the table in the module docstring)", () => {
  const tagToFamily = tagToMistakeFamilySlugOf(exampleFamilies());
  expect(misconceptionIdToMistakeFamilySlugOf(sn2Version().reactionDocument, tagToFamily)).toEqual({
    "attack-on-bromine": "bond-to-the-electron-poor-atom",
    "bromide-attacks-carbon": "pick-the-real-nucleophile",
    "bond-electrons-to-carbon": "electrons-go-to-the-electronegative-atom",
  });
});

it("leaves out a misconception whose tag is in no family", () => {
  const tagToFamily = new Map([["attack-leaving-group", "bond-to-the-electron-poor-atom"]]);
  expect(misconceptionIdToMistakeFamilySlugOf(sn2Version().reactionDocument, tagToFamily)).toEqual({
    "attack-on-bromine": "bond-to-the-electron-poor-atom",
  });
});

it("a catalogue built with mistake families carries them and each entry's map", () => {
  const catalogue = assembleCatalogue(
    [sn2Version()],
    undefined,
    "2026-12-01",
    "2026-12-01T10:00:00Z",
    { mistakeFamilies: exampleFamilies() },
  );
  expect(catalogue.mistakeFamilies).toHaveLength(8);
  expect(catalogue.reactions[0]?.misconceptionIdToMistakeFamilySlug).toMatchObject({
    "attack-on-bromine": "bond-to-the-electron-poor-atom",
  });
  expect(catalogueSchemaViolationPaths(catalogue)).toEqual([]);
});

it("a catalogue built without mistake families has neither field", () => {
  const catalogue = assembleCatalogue(
    [sn2Version()],
    undefined,
    "2026-12-01",
    "2026-12-01T10:00:00Z",
  );
  expect("mistakeFamilies" in catalogue).toBe(false);
  expect("misconceptionIdToMistakeFamilySlug" in (catalogue.reactions[0] ?? {})).toBe(false);
});

it("reads a clean file and prints nothing", () => {
  const printed: string[] = [];
  const tags = new Set(tagToMistakeFamilySlugOf(exampleFamilies()).keys());
  const document = readMistakeFamiliesFile(EXAMPLE_FAMILIES_PATH, tags, (line) =>
    printed.push(line),
  );
  expect(document.mistakeFamilies).toHaveLength(8);
  expect(printed).toEqual([]);
});

it("prints warnings and still reads the file", () => {
  const printed: string[] = [];
  const tagsWithANewOne = new Set([
    ...tagToMistakeFamilySlugOf(exampleFamilies()).keys(),
    "new-tag",
  ]);
  readMistakeFamiliesFile(EXAMPLE_FAMILIES_PATH, tagsWithANewOne, (line) => printed.push(line));
  expect(printed).toEqual([
    expect.stringContaining("warning misconception-tag-in-no-family at /mistakeFamilies: new-tag"),
  ]);
});

it("refuses a file with a lint error", () => {
  const brokenPath = join(newTemporaryFolder("mistake-families"), "mistakeFamilies.json");
  writeFileSync(brokenPath, JSON.stringify({ formatVersion: 1, mistakeFamilies: [] }));
  expect(() => readMistakeFamiliesFile(brokenPath, new Set(), () => undefined)).toThrow(
    expect.objectContaining({ errorCode: "mistake-families-not-valid" }) as CatalogueBuildError,
  );
});
