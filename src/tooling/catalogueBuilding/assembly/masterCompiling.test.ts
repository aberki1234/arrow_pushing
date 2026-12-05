/** Tests for masterCompiling.ts on the example challenges, queue and reactions. */
import { describe, expect, test } from "vitest";
import { exampleReactionFile } from "../../../testSupport/exampleReactionFiles.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";
import { contentHashOf } from "../naming/staticFileNaming.js";
import type { PublishedVersion } from "./publishedVersions.js";
import { preferredProductStateOf } from "./catalogueAssembly.js";
import {
  type ReadMasterFiles,
  debriefFigureCopies,
  masterCatalogueFields,
  masterWithheldReactionSlugs,
  readMasterFiles,
} from "./masterCompiling.js";

function publishedExample(reactionSlug: string): PublishedVersion {
  const reactionDocument = exampleReactionFile(`${reactionSlug}.json`);
  return {
    reactionSlug,
    reactionVersion: 1,
    reactionDocument,
    contentHash: contentHashOf(reactionDocument),
    sourcePath: `${reactionSlug}.json`,
  };
}

const PUBLISHED = [
  publishedExample("sn2-hydroxide-bromomethane"),
  publishedExample("wittig-methylenation-cyclohexanone"),
  publishedExample("aldol-addition-base"),
];
const PUBLISHED_SLUGS = new Set(PUBLISHED.map((version) => version.reactionSlug));

function exampleFiles(publishedSlugs: ReadonlySet<string> = PUBLISHED_SLUGS): ReadMasterFiles {
  return readMasterFiles(
    "fixtures/master",
    "fixtures/master_queue/masterQueue.json",
    publishedSlugs,
    () => undefined,
  );
}

describe("readMasterFiles", () => {
  test("reads the clean challenges and the queue", () => {
    const files = exampleFiles();
    expect(files.challenges.map((challenge) => challenge.challengeSlug)).toEqual([
      "example-cascade",
      "example-route",
    ]);
    expect(files.queuedChallengeSlugs).toEqual(["example-route", "example-cascade"]);
  });

  test("a missing folder or queue file reads as none", () => {
    const files = readMasterFiles("no/such/folder", "no/such/queue.json", PUBLISHED_SLUGS, () => {
      // nothing is printed for files that do not exist
    });
    expect(files.challenges).toEqual([]);
    expect(files.queuedChallengeSlugs).toEqual([]);
  });

  test("warnings are printed and a lint error refuses the build", () => {
    const lines: string[] = [];
    readMasterFiles(
      "fixtures/master",
      "fixtures/master_queue/masterQueue.json",
      new Set(),
      (line) => lines.push(line),
    );
    expect(lines.join("\n")).toContain("warning step-not-published");
    expect(() =>
      readMasterFiles("fixtures/master", "fixtures/master", PUBLISHED_SLUGS, () => undefined),
    ).toThrow(CatalogueBuildError);
  });
});

describe("masterCatalogueFields", () => {
  test("a new calendar starts this week; each step carries its product", () => {
    const fields = masterCatalogueFields(exampleFiles(), PUBLISHED, undefined, "2026-12-10");
    expect(fields.weekStartToMasterChallengeSlug).toEqual({ "2026-12-06": "example-route" });
    expect(fields.unshownMasterChallengeSlugs).toEqual(["example-cascade"]);
    expect(fields.masterChallenges.map((challenge) => challenge.challengeSlug)).toEqual([
      "example-route",
      "example-cascade",
    ]);
    const [firstStep] = fields.masterChallenges[0]?.steps ?? [];
    expect(firstStep?.productState).toEqual(
      preferredProductStateOf(exampleReactionFile("sn2-hydroxide-bromomethane.json")),
    );
    expect(firstStep?.notDrawnBefore).toEqual(["MeOH, HBr"]);
    expect("formatVersion" in (fields.masterChallenges[0] ?? {})).toBe(false);
  });

  test("a challenge whose step is not published stays out of the queue", () => {
    const withoutAldol = new Set([
      "sn2-hydroxide-bromomethane",
      "wittig-methylenation-cyclohexanone",
    ]);
    const fields = masterCatalogueFields(
      exampleFiles(withoutAldol),
      PUBLISHED.filter((version) => withoutAldol.has(version.reactionSlug)),
      undefined,
      "2026-12-10",
    );
    expect(fields.unshownMasterChallengeSlugs).toEqual([]);
    expect(fields.masterChallenges.map((challenge) => challenge.challengeSlug)).toEqual([
      "example-route",
    ]);
  });
});

describe("masterCatalogueFields across builds", () => {
  test("a shown challenge whose file has gone is carried over from the previous catalogue", () => {
    const first = masterCatalogueFields(exampleFiles(), PUBLISHED, undefined, "2026-12-10");
    const filesLater = { ...exampleFiles(), challenges: [], queuedChallengeSlugs: [] };
    const later = masterCatalogueFields(filesLater, PUBLISHED, first, "2026-12-15");
    expect(later.weekStartToMasterChallengeSlug).toEqual({
      "2026-12-06": "example-route",
      "2026-12-13": "example-cascade",
    });
    expect(later.masterChallenges).toEqual(first.masterChallenges);
  });

  test("the queue's week count keeps a challenge for the next week too", () => {
    const files = { ...exampleFiles(), challengeSlugToWeekCount: { "example-route": 2 } };
    const fields = masterCatalogueFields(files, PUBLISHED, undefined, "2026-12-12");
    expect(fields.unshownMasterChallengeSlugs).toEqual(["example-route", "example-cascade"]);
  });

  test("a frozen week whose challenge is nowhere refuses the build", () => {
    const previous = { weekStartToMasterChallengeSlug: { "2026-12-06": "vanished" } };
    const files = { ...exampleFiles(), challenges: [], queuedChallengeSlugs: [] };
    expect(() => masterCatalogueFields(files, PUBLISHED, previous, "2026-12-10")).toThrow(
      /master-challenge-missing|vanished/,
    );
  });
});

test("debrief figures of the challenges held are copied to m/<slug>/figures/", () => {
  const files = exampleFiles();
  const challenge = { ...files.challenges[1], debriefFigurePaths: ["figures/route.svg"] };
  const copies = debriefFigureCopies(
    { ...files, challenges: [challenge as (typeof files.challenges)[number]] },
    [{ ...(challenge as (typeof files.challenges)[number]) }],
  );
  expect(copies).toEqual([
    {
      sourcePath: "fixtures/master/figures/route.svg",
      sitePath: "m/example-route/figures/route.svg",
    },
  ]);
});

describe("masterWithheldReactionSlugs", () => {
  test("a queued challenge's reactions are not for the daily, and stay in for its week", () => {
    const files = exampleFiles();
    const fields = masterCatalogueFields(files, PUBLISHED, undefined, "2026-12-10");
    expect(masterWithheldReactionSlugs(files, fields, "2026-12-10")).toEqual({
      notForDaily: new Set(["aldol-addition-base"]),
      leftOut: new Set(),
    });
    expect(masterWithheldReactionSlugs(files, fields, "2026-12-13").notForDaily).toEqual(new Set());
  });

  test("a challenge not ready yet keeps its published reactions out of the catalogue", () => {
    const published = PUBLISHED.filter(
      (version) => version.reactionSlug !== "wittig-methylenation-cyclohexanone",
    );
    const files = exampleFiles(new Set(published.map((version) => version.reactionSlug)));
    const fields = masterCatalogueFields(files, published, undefined, "2026-12-10");
    expect(fields.weekStartToMasterChallengeSlug).toEqual({ "2026-12-06": "example-cascade" });
    expect(masterWithheldReactionSlugs(files, fields, "2026-12-10")).toEqual({
      notForDaily: new Set(["sn2-hydroxide-bromomethane", "wittig-methylenation-cyclohexanone"]),
      leftOut: new Set(["sn2-hydroxide-bromomethane", "wittig-methylenation-cyclohexanone"]),
    });
  });
});
