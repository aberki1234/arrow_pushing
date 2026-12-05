/**
 * Lint the Master files on disk (docs/schema-design.md §6.3): every challenge file (*.json) in a
 * folder and the queue file. Used by the linter's lint-master command and the catalogue build.
 *
 * Rules that read the file system, beside those of masterChallengeLint.ts
 *   file-not-readable             (error)   a file is not JSON.
 *   challenge-slug-not-file-name  (error)   <challengeSlug>.json is not the file's name.
 *   challenge-slug-repeated       (error)   another file has the same challengeSlug.
 *   debrief-figure-missing        (error)   a debrief figure names no file beside the challenge.
 *   challenge-not-queued          (warning) a challenge file the queue does not name.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type {
  MasterChallengeDocument,
  MasterQueueDocument,
} from "../../../core/masterChallengeFiles/masterChallengeFiles.js";
import { type LintFinding, lintError, lintWarning } from "../findings/lintFindings.js";
import { lintMasterChallenge, lintMasterQueue } from "./masterChallengeLint.js";

export interface MasterFolderLint {
  /** Each linted file's findings, by its path; files without findings are listed too. */
  readonly filePathToFindings: ReadonlyMap<string, readonly LintFinding[]>;
  /** The challenge files without errors, in file-name order. */
  readonly challenges: readonly MasterChallengeDocument[];
  /** The queue, or null when it has an error. */
  readonly queue: MasterQueueDocument | null;
}

/** The parsed file, or a file-not-readable finding. */
function readJson(filePath: string): { document: unknown } | LintFinding {
  try {
    return { document: JSON.parse(readFileSync(filePath, "utf-8")) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return lintError("file-not-readable", [], message);
  }
}

function hasError(findings: readonly LintFinding[]): boolean {
  return findings.some((finding) => finding.lintLevel === "error");
}

/** The findings of a schema-valid challenge that only the file system can give. */
function fileFindings(
  challenge: MasterChallengeDocument,
  challengePath: string,
  slugsSoFar: ReadonlySet<string>,
): LintFinding[] {
  const findings: LintFinding[] = [];
  if (basename(challengePath) !== `${challenge.challengeSlug}.json`) {
    findings.push(
      lintError(
        "challenge-slug-not-file-name",
        ["challengeSlug"],
        `the file should be called ${challenge.challengeSlug}.json`,
      ),
    );
  }
  if (slugsSoFar.has(challenge.challengeSlug)) {
    findings.push(
      lintError(
        "challenge-slug-repeated",
        ["challengeSlug"],
        `another challenge file has the slug ${challenge.challengeSlug}`,
      ),
    );
  }
  (challenge.debriefFigurePaths ?? []).forEach((figurePath, position) => {
    const figureFile = join(challengePath, "..", figurePath);
    if (!existsSync(figureFile) || !statSync(figureFile).isFile()) {
      findings.push(
        lintError(
          "debrief-figure-missing",
          ["debriefFigurePaths", position],
          `${figurePath} is not a file beside the challenge file (looked for ${figureFile})`,
        ),
      );
    }
  });
  return findings;
}

/** One challenge file's findings, and the challenge when it has no error. */
function lintChallengeFile(
  challengePath: string,
  publishedReactionSlugs: ReadonlySet<string>,
  slugsSoFar: ReadonlySet<string>,
): { findings: LintFinding[]; challenge: MasterChallengeDocument | null } {
  const read = readJson(challengePath);
  if (!("document" in read)) {
    return { findings: [read], challenge: null };
  }
  const findings = lintMasterChallenge(read.document, publishedReactionSlugs);
  if (hasError(findings)) {
    return { findings, challenge: null };
  }
  const challenge = read.document as MasterChallengeDocument; // no schema violation
  findings.push(...fileFindings(challenge, challengePath, slugsSoFar));
  return { findings, challenge: hasError(findings) ? null : challenge };
}

/** Each challenge file's findings, and the challenges without errors. */
function lintChallengeFiles(
  masterFolder: string,
  publishedReactionSlugs: ReadonlySet<string>,
): { pathToFindings: Map<string, LintFinding[]>; challenges: MasterChallengeDocument[] } {
  const pathToFindings = new Map<string, LintFinding[]>();
  const challenges: MasterChallengeDocument[] = [];
  const slugsSoFar = new Set<string>();
  const fileNames = readdirSync(masterFolder)
    .filter((fileName) => fileName.endsWith(".json"))
    .sort();
  for (const fileName of fileNames) {
    const challengePath = join(masterFolder, fileName);
    const { findings, challenge } = lintChallengeFile(
      challengePath,
      publishedReactionSlugs,
      slugsSoFar,
    );
    if (challenge !== null) {
      challenges.push(challenge);
      slugsSoFar.add(challenge.challengeSlug);
    }
    pathToFindings.set(challengePath, findings);
  }
  return { pathToFindings, challenges };
}

/** `queuePath` null: no queue file yet, read as an empty queue. */
export function lintMasterFolder(
  masterFolder: string,
  queuePath: string | null,
  publishedReactionSlugs: ReadonlySet<string>,
): MasterFolderLint {
  const { pathToFindings, challenges } = lintChallengeFiles(masterFolder, publishedReactionSlugs);
  const challengeSlugs = new Set(challenges.map((challenge) => challenge.challengeSlug));
  const read =
    queuePath === null
      ? { document: { formatVersion: 1, challengeSlugs: [] } }
      : readJson(queuePath);
  const queueFindings =
    "document" in read ? lintMasterQueue(read.document, challengeSlugs) : [read];
  const queue =
    "document" in read && !hasError(queueFindings) ? (read.document as MasterQueueDocument) : null;
  for (const challenge of queue === null ? [] : challenges) {
    if (!queue?.challengeSlugs.includes(challenge.challengeSlug)) {
      const challengePath = join(masterFolder, `${challenge.challengeSlug}.json`);
      pathToFindings
        .get(challengePath)
        ?.push(lintWarning("challenge-not-queued", [], "the queue does not name this challenge"));
    }
  }
  if (queuePath !== null) {
    pathToFindings.set(queuePath, queueFindings);
  }
  return { filePathToFindings: pathToFindings, challenges, queue };
}
