/**
 * Tests for mistakeFamilyLint.ts and mistakeFamilyFileLint.ts.
 *
 * The example file (fixtures/mistake_families/mistakeFamilies.json) places exactly the 11 tags the
 * example reactions in fixtures/reactions/ use (counted by hand with grep), so it lints clean
 * against them. Each case edits it to break one rule; the expected finding is worked out by hand
 * from the rules in the module docstring.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { readFixtureJson } from "../../../testSupport/fixtureFiles.js";
import { newTemporaryFolder } from "../../../testSupport/reactionCopies.js";
import { applyReactionEdits } from "../../../testSupport/reactionEdits.js";
import { lintMistakeFamilies } from "./mistakeFamilyLint.js";
import {
  lintMistakeFamiliesFile,
  publishedMisconceptionTagsInFolder,
} from "./mistakeFamilyFileLint.js";

// The tags of the example reactions in fixtures/reactions/ (grep "misconceptionTag").
const EXAMPLE_MISCONCEPTION_TAGS: ReadonlySet<string> = new Set([
  "ambident-wrong-end",
  "attack-electron-rich-atom",
  "attack-leaving-group",
  "attack-non-electrophile",
  "electrons-toward-less-electronegative-atom",
  "hypervalent-product",
  "leaving-group-as-nucleophile",
  "not-anti-periplanar",
  "pi-to-own-atom",
  "reverse-step",
  "unproductive-addition",
]);

function exampleMistakeFamilies(): Record<string, unknown> {
  return readFixtureJson("mistake_families/mistakeFamilies.json") as Record<string, unknown>;
}

function findingsAfter(edits: readonly Record<string, unknown>[]): [string, string, string][] {
  return lintMistakeFamilies(
    applyReactionEdits(exampleMistakeFamilies(), edits),
    EXAMPLE_MISCONCEPTION_TAGS,
  ).map((finding) => [finding.lintRuleId, finding.lintLevel, finding.instancePath]);
}

it("the example mistake families lint clean against the example reactions", () => {
  expect(lintMistakeFamilies(exampleMistakeFamilies(), EXAMPLE_MISCONCEPTION_TAGS)).toEqual([]);
});

it("a schema violation is reported alone: no other rule runs", () => {
  // The slug is repeated too, but a file that breaks the schema is not read any further.
  const findings = findingsAfter([
    { pathToDelete: ["mistakeFamilies", 0, "rule"] },
    { pathToSet: ["mistakeFamilies", 1, "mistakeFamilySlug"], newValue: "undoing-the-last-step" },
  ]);
  expect(findings.map(([lintRuleId]) => lintRuleId)).toEqual(["schema-violation"]);
});

it("a repeated family slug is an error at the second family", () => {
  expect(
    findingsAfter([
      { pathToSet: ["mistakeFamilies", 3, "mistakeFamilySlug"], newValue: "no-fifth-bond" },
    ]),
  ).toEqual([["mistake-family-slug-repeated", "error", "/mistakeFamilies/3/mistakeFamilySlug"]]);
});

it("a tag in two families is an error at its second listing", () => {
  // reverse-step is family 2's; family 6 lists it as well, after its own tag.
  expect(
    findingsAfter([
      {
        pathToSet: ["mistakeFamilies", 6, "misconceptionTags"],
        newValue: ["unproductive-addition", "reverse-step"],
      },
    ]),
  ).toEqual([
    ["misconception-tag-in-two-families", "error", "/mistakeFamilies/6/misconceptionTags/1"],
  ]);
});

it("a published tag in no family is a warning naming the tag", () => {
  // Removing family 1 leaves hypervalent-product, used by an example reaction, unplaced.
  const findings = lintMistakeFamilies(
    applyReactionEdits(exampleMistakeFamilies(), [
      { pathToSet: ["mistakeFamilies", 1, "misconceptionTags"], newValue: ["octet"] },
    ]),
    EXAMPLE_MISCONCEPTION_TAGS,
  );
  const unplaced = findings.filter(
    (finding) => finding.lintRuleId === "misconception-tag-in-no-family",
  );
  expect(unplaced).toEqual([
    expect.objectContaining({ lintLevel: "warning", instancePath: "/mistakeFamilies" }),
  ]);
  expect(unplaced[0]?.message).toContain("hypervalent-product");
});

it("a listed tag no published reaction uses is a warning at that listing", () => {
  // The same edit: "octet" is in no example reaction.
  const findings = findingsAfter([
    { pathToSet: ["mistakeFamilies", 1, "misconceptionTags"], newValue: ["octet"] },
  ]);
  expect(findings).toContainEqual([
    "misconception-tag-not-published",
    "warning",
    "/mistakeFamilies/1/misconceptionTags/0",
  ]);
});

it("reads the tags of every reaction file under a folder", () => {
  expect(publishedMisconceptionTagsInFolder("fixtures/reactions")).toEqual(
    EXAMPLE_MISCONCEPTION_TAGS,
  );
});

it("the real mistake families have no errors against the published reactions", () => {
  // Every tag of content/published was placed when the families were drafted (2026-11-29).
  const fileLint = lintMistakeFamiliesFile(
    "content/mistakeFamilies.json",
    publishedMisconceptionTagsInFolder("content/published"),
  );
  expect(fileLint.filter((finding) => finding.lintLevel === "error")).toEqual([]);
});

it("a file that is not JSON is one error", () => {
  const notJsonPath = join(newTemporaryFolder("mistake-families"), "mistakeFamilies.json");
  writeFileSync(notJsonPath, "{ not json");
  const fileLint = lintMistakeFamiliesFile(notJsonPath, new Set());
  expect(fileLint.map((finding) => finding.lintRuleId)).toEqual(["file-not-readable"]);
});
