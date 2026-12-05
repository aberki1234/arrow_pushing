/** Tests for masterChallengeFiles.ts: the challenge and queue schemas on the fixtures and edits. */
import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  masterChallengeSchemaViolations,
  masterQueueSchemaViolations,
} from "./masterChallengeFiles.js";

function fixture(path: string): Record<string, unknown> {
  return JSON.parse(readFileSync(path, "utf-8")) as Record<string, unknown>;
}

const ROUTE = fixture("fixtures/master/example-route.json");
const CASCADE = fixture("fixtures/master/example-cascade.json");
const QUEUE = fixture("fixtures/master_queue/masterQueue.json");

function violationPaths(document: unknown): string[] {
  return masterChallengeSchemaViolations(document).map((violation) => violation.instancePath);
}

describe("masterChallengeSchemaViolations", () => {
  test("the example challenges are valid", () => {
    expect(masterChallengeSchemaViolations(ROUTE)).toEqual([]);
    expect(masterChallengeSchemaViolations(CASCADE)).toEqual([]);
  });

  test("a challenge needs a debrief", () => {
    const withoutDebrief = Object.fromEntries(
      Object.entries(ROUTE).filter(([key]) => key !== "debrief"),
    );
    expect(masterChallengeSchemaViolations(withoutDebrief)).not.toEqual([]);
  });

  test("a challenge needs at least one step", () => {
    expect(violationPaths({ ...ROUTE, steps: [] })).toContain("/steps");
  });

  test("a challenge has as many steps as its route has distinct mechanisms (SPEC §1)", () => {
    const steps = Array.from({ length: 12 }, () => ({
      reactionSlug: "sn2-hydroxide-bromomethane",
    }));
    expect(masterChallengeSchemaViolations({ ...ROUTE, steps })).toEqual([]);
  });

  test("a not-drawn line is a non-empty text in a non-empty list", () => {
    const steps = [{ reactionSlug: "sn2-hydroxide-bromomethane", notDrawnBefore: [""] }];
    expect(violationPaths({ ...ROUTE, steps })).toContain("/steps/0/notDrawnBefore/0");
    const emptyList = [{ reactionSlug: "sn2-hydroxide-bromomethane", notDrawnAfter: [] }];
    expect(violationPaths({ ...ROUTE, steps: emptyList })).toContain("/steps/0/notDrawnAfter");
  });

  test("a debrief figure is an SVG in figures/", () => {
    expect(violationPaths({ ...ROUTE, debriefFigurePaths: ["route.png"] })).toContain(
      "/debriefFigurePaths/0",
    );
  });

  test("an unknown key is refused", () => {
    expect(masterChallengeSchemaViolations({ ...ROUTE, weekStart: "2026-12-06" })).not.toEqual([]);
  });
});

describe("masterQueueSchemaViolations", () => {
  test("the example queue is valid", () => {
    expect(masterQueueSchemaViolations(QUEUE)).toEqual([]);
  });

  test("a challenge is queued at most once", () => {
    const repeated = { formatVersion: 1, challengeSlugs: ["example-route", "example-route"] };
    expect(masterQueueSchemaViolations(repeated)).not.toEqual([]);
  });

  test("a challenge runs for a whole number of weeks, at least 2 when given", () => {
    const queue = (weekCount: unknown): unknown => ({
      formatVersion: 1,
      challengeSlugs: ["example-route"],
      challengeSlugToWeekCount: { "example-route": weekCount },
    });
    expect(masterQueueSchemaViolations(queue(2))).toEqual([]);
    expect(masterQueueSchemaViolations(queue(1))).not.toEqual([]);
    expect(masterQueueSchemaViolations(queue(1.5))).not.toEqual([]);
  });

  test("an empty queue is valid", () => {
    expect(masterQueueSchemaViolations({ formatVersion: 1, challengeSlugs: [] })).toEqual([]);
  });
});
