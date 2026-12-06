/** Tests for masterChallengeLint.ts on the example challenge and edits of it. */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import type { LintFinding } from "../findings/lintFindings.js";
import { lintMasterChallenge, lintMasterQueue } from "./masterChallengeLint.js";

const ROUTE = JSON.parse(readFileSync("fixtures/master/example-route.json", "utf-8")) as Record<
  string,
  unknown
>;
const PUBLISHED = new Set(["sn2-hydroxide-bromomethane", "wittig-methylenation-cyclohexanone"]);

function ruleAt(findings: readonly LintFinding[]): string[] {
  return findings.map(
    (finding) => `${finding.lintLevel} ${finding.lintRuleId} ${finding.instancePath}`,
  );
}

describe("lintMasterChallenge", () => {
  test("the example challenge is clean", () => {
    expect(lintMasterChallenge(ROUTE, PUBLISHED)).toEqual([]);
  });

  test("a schema violation is reported alone", () => {
    expect(ruleAt(lintMasterChallenge({ ...ROUTE, steps: [] }, new Set()))).toEqual([
      "error schema-violation /steps",
    ]);
  });

  test("a reaction may be the reaction of one step only", () => {
    const steps = [
      { reactionSlug: "sn2-hydroxide-bromomethane" },
      { reactionSlug: "sn2-hydroxide-bromomethane" },
    ];
    expect(ruleAt(lintMasterChallenge({ ...ROUTE, steps }, PUBLISHED))).toEqual([
      "error step-reaction-repeated /steps/1/reactionSlug",
    ]);
  });

  test("an unpublished step's reaction is a warning", () => {
    const steps = [{ reactionSlug: "not-yet-published" }];
    expect(ruleAt(lintMasterChallenge({ ...ROUTE, steps }, PUBLISHED))).toEqual([
      "warning step-not-published /steps/0/reactionSlug",
    ]);
  });
});

test("a step preparing a reagent sits between two steps, without not-drawn arrows", () => {
  const published = new Set([...PUBLISHED, "third", "fourth"]);
  const middle = [
    { reactionSlug: "sn2-hydroxide-bromomethane" },
    { reactionSlug: "wittig-methylenation-cyclohexanone", preparesReagent: true },
    { reactionSlug: "third" },
  ];
  expect(lintMasterChallenge({ ...ROUTE, steps: middle }, published)).toEqual([]);
  const misplaced = [
    { reactionSlug: "sn2-hydroxide-bromomethane", preparesReagent: true },
    {
      reactionSlug: "wittig-methylenation-cyclohexanone",
      preparesReagent: true,
      notDrawnAfter: ["TBAF"],
    },
    { reactionSlug: "third" },
    { reactionSlug: "fourth", preparesReagent: true },
  ];
  expect(ruleAt(lintMasterChallenge({ ...ROUTE, steps: misplaced }, published))).toEqual([
    "error reagent-step-at-end /steps/0/preparesReagent",
    "error reagent-step-not-drawn /steps/1/preparesReagent",
    "error reagent-step-at-end /steps/3/preparesReagent",
  ]);
});

describe("lintMasterQueue", () => {
  const files = new Set(["example-route", "example-cascade"]);

  test("a queue naming only challenges with files is clean", () => {
    const queue = { formatVersion: 1, challengeSlugs: ["example-cascade", "example-route"] };
    expect(lintMasterQueue(queue, files)).toEqual([]);
  });

  test("a queued slug without a file is an error", () => {
    const queue = { formatVersion: 1, challengeSlugs: ["example-route", "no-such-challenge"] };
    expect(ruleAt(lintMasterQueue(queue, files))).toEqual([
      "error queued-challenge-missing /challengeSlugs/1",
    ]);
  });

  test("a challenge may run for several weeks; the count names a queued challenge", () => {
    const queue = {
      formatVersion: 1,
      challengeSlugs: ["example-route"],
      challengeSlugToWeekCount: { "example-route": 2, "example-cascade": 2 },
    };
    expect(ruleAt(lintMasterQueue(queue, files))).toEqual([
      "error week-count-not-queued /challengeSlugToWeekCount/example-cascade",
    ]);
  });

  test("a queue breaking its schema reports only that", () => {
    const queue = { formatVersion: 1, challengeSlugs: ["a", "a"] };
    expect(ruleAt(lintMasterQueue(queue, files))).toEqual([
      "error schema-violation /challengeSlugs",
    ]);
  });
});
