/**
 * Tests for mistakeFamilySchemaViolations.ts. The example file
 * (fixtures/mistake_families/mistakeFamilies.json) and the real one (content/mistakeFamilies.json)
 * are valid; each edit below breaks one rule of schema/mistakeFamilies.schema.json, and the
 * expected instance path is the value that rule is written on.
 */
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { readFixtureJson } from "../../testSupport/fixtureFiles.js";
import { applyReactionEdits } from "../../testSupport/reactionEdits.js";
import { mistakeFamilySchemaViolations } from "./mistakeFamilySchemaViolations.js";

function exampleMistakeFamilies(): Record<string, unknown> {
  return readFixtureJson("mistake_families/mistakeFamilies.json") as Record<string, unknown>;
}

it("the example mistake families are valid", () => {
  expect(mistakeFamilySchemaViolations(exampleMistakeFamilies())).toEqual([]);
});

it("the real mistake families are valid", () => {
  const realDocument: unknown = JSON.parse(readFileSync("content/mistakeFamilies.json", "utf-8"));
  expect(mistakeFamilySchemaViolations(realDocument)).toEqual([]);
});

it.each([
  {
    caseName: "an unknown format version",
    edit: { pathToSet: ["formatVersion"], newValue: 2 },
    expectedPath: "/formatVersion",
  },
  {
    caseName: "no mistake families",
    edit: { pathToSet: ["mistakeFamilies"], newValue: [] },
    expectedPath: "/mistakeFamilies",
  },
  {
    caseName: "a family without a name",
    edit: { pathToDelete: ["mistakeFamilies", 0, "name"] },
    expectedPath: "/mistakeFamilies/0",
  },
  {
    caseName: "an empty rule",
    edit: { pathToSet: ["mistakeFamilies", 1, "rule"], newValue: "" },
    expectedPath: "/mistakeFamilies/1/rule",
  },
  {
    caseName: "a family slug in capitals",
    edit: { pathToSet: ["mistakeFamilies", 0, "mistakeFamilySlug"], newValue: "No-Fifth-Bond" },
    expectedPath: "/mistakeFamilies/0/mistakeFamilySlug",
  },
  {
    caseName: "retested written as text",
    edit: { pathToSet: ["mistakeFamilies", 7, "retested"], newValue: "no" },
    expectedPath: "/mistakeFamilies/7/retested",
  },
  {
    caseName: "a family with no tags",
    edit: { pathToSet: ["mistakeFamilies", 2, "misconceptionTags"], newValue: [] },
    expectedPath: "/mistakeFamilies/2/misconceptionTags",
  },
  {
    caseName: "a tag listed twice in one family",
    edit: {
      pathToSet: ["mistakeFamilies", 2, "misconceptionTags"],
      newValue: ["reverse-step", "reverse-step"],
    },
    expectedPath: "/mistakeFamilies/2/misconceptionTags",
  },
  {
    caseName: "an unknown key on a family",
    edit: { pathToSet: ["mistakeFamilies", 0, "severity"], newValue: "wrong" },
    expectedPath: "/mistakeFamilies/0",
  },
])("$caseName breaks the schema at $expectedPath", ({ edit, expectedPath }) => {
  const violations = mistakeFamilySchemaViolations(
    applyReactionEdits(exampleMistakeFamilies(), [edit]),
  );
  expect(violations.map((violation) => violation.instancePath)).toContain(expectedPath);
});
