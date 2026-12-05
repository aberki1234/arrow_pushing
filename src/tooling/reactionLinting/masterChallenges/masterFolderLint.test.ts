/** Tests for masterFolderLint.ts: the example folder, and edited copies in a temporary folder. */
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, test } from "vitest";
import { lintMasterFolder } from "./masterFolderLint.js";

const PUBLISHED = new Set([
  "sn2-hydroxide-bromomethane",
  "wittig-methylenation-cyclohexanone",
  "aldol-addition-base",
]);
const temporaryFolders: string[] = [];

/** A copy of fixtures/master and its queue, to edit. */
function copiedFolder(): { masterFolder: string; queuePath: string } {
  const root = mkdtempSync(join(tmpdir(), "master-lint-"));
  temporaryFolders.push(root);
  cpSync("fixtures/master", join(root, "master"), { recursive: true });
  cpSync("fixtures/master_queue/masterQueue.json", join(root, "masterQueue.json"));
  return { masterFolder: join(root, "master"), queuePath: join(root, "masterQueue.json") };
}

/** Every finding as "<file name>: <level> <rule> <path>". */
function findingLines(lint: ReturnType<typeof lintMasterFolder>): string[] {
  return [...lint.filePathToFindings].flatMap(([filePath, findings]) =>
    findings.map(
      (finding) =>
        `${filePath.split("/").at(-1) ?? ""}: ` +
        `${finding.lintLevel} ${finding.lintRuleId} ${finding.instancePath}`,
    ),
  );
}

afterEach(() => {
  for (const folder of temporaryFolders.splice(0)) {
    rmSync(folder, { recursive: true, force: true });
  }
});

describe("lintMasterFolder: names and slugs", () => {
  test("the example folder and queue are clean, and their documents are returned", () => {
    const lint = lintMasterFolder(
      "fixtures/master",
      "fixtures/master_queue/masterQueue.json",
      PUBLISHED,
    );
    expect(findingLines(lint)).toEqual([]);
    expect(lint.challenges.map((challenge) => challenge.challengeSlug)).toEqual([
      "example-cascade",
      "example-route",
    ]);
    expect(lint.queue?.challengeSlugs).toEqual(["example-route", "example-cascade"]);
  });

  test("a challenge file must be named after its slug", () => {
    const { masterFolder, queuePath } = copiedFolder();
    cpSync(join(masterFolder, "example-route.json"), join(masterFolder, "renamed.json"));
    rmSync(join(masterFolder, "example-route.json"));
    const lines = findingLines(lintMasterFolder(masterFolder, queuePath, PUBLISHED));
    expect(lines).toContain("renamed.json: error challenge-slug-not-file-name /challengeSlug");
  });

  test("two files with one slug: the second is an error and left out", () => {
    const { masterFolder, queuePath } = copiedFolder();
    cpSync(join(masterFolder, "example-route.json"), join(masterFolder, "zz-copy.json"));
    const lint = lintMasterFolder(masterFolder, queuePath, PUBLISHED);
    expect(findingLines(lint)).toContain(
      "zz-copy.json: error challenge-slug-repeated /challengeSlug",
    );
    expect(lint.challenges.map((challenge) => challenge.challengeSlug)).toEqual([
      "example-cascade",
      "example-route",
    ]);
  });
});

describe("lintMasterFolder: figures, unreadable files and the queue", () => {
  test("a missing debrief figure is an error", () => {
    const { masterFolder, queuePath } = copiedFolder();
    const cascade = {
      formatVersion: 1,
      challengeSlug: "example-cascade",
      title: "t",
      goal: "g",
      steps: [{ reactionSlug: "aldol-addition-base" }],
      debrief: "d",
      debriefFigurePaths: ["figures/route.svg"],
    };
    writeFileSync(join(masterFolder, "example-cascade.json"), JSON.stringify(cascade));
    const lint = lintMasterFolder(masterFolder, queuePath, PUBLISHED);
    expect(findingLines(lint)).toContain(
      "example-cascade.json: error debrief-figure-missing /debriefFigurePaths/0",
    );
    expect(lint.challenges.map((challenge) => challenge.challengeSlug)).toEqual(["example-route"]);
  });

  test("a file that is not JSON is an error; a challenge not queued is a warning", () => {
    const { masterFolder, queuePath } = copiedFolder();
    writeFileSync(join(masterFolder, "broken.json"), "{ not json");
    writeFileSync(
      queuePath,
      JSON.stringify({ formatVersion: 1, challengeSlugs: ["example-route"] }),
    );
    const lines = findingLines(lintMasterFolder(masterFolder, queuePath, PUBLISHED));
    expect(lines).toContain("broken.json: error file-not-readable ");
    expect(lines).toContain("example-cascade.json: warning challenge-not-queued ");
  });

  test("a queue naming a missing challenge has an error and is not returned", () => {
    const { masterFolder, queuePath } = copiedFolder();
    rmSync(join(masterFolder, "example-cascade.json"));
    const lint = lintMasterFolder(masterFolder, queuePath, PUBLISHED);
    expect(findingLines(lint)).toContain(
      "masterQueue.json: error queued-challenge-missing /challengeSlugs/1",
    );
    expect(lint.queue).toBeNull();
  });
});
