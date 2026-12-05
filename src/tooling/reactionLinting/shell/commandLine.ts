/**
 * The linter's command line, run with `npx tsx src/tooling/reactionLinting/shell/runFromShell.ts`.
 *
 * Commands
 *   lint FILE... [--json]
 *     Lint each reaction file. Prints one line per lint finding ("<file>: error <rule id> at
 *     <instance path>: <message>"), or with --json a list of lint reports
 *     ({reactionFile, lintFindings, errorCount, warningCount}).
 *     Exit status 1 if any file has an error or cannot be read as JSON; warnings alone give 0.
 *   seed-coordinates FILE...
 *     Fill in RDKit coordinates for each state whose coordinates do not cover exactly its atoms,
 *     and write the file back (2-space JSON) if anything changed. Prints the states seeded.
 *     Exit status 1 if a file cannot be read as JSON.
 *   lint-tracks FILE... --published-folder FOLDER
 *     Lint each track file (schema/track.schema.json; docs/schema-design.md §6.1). The published
 *     reactions are the reaction files anywhere under FOLDER, by their reactionSlug. Prints one
 *     line per lint finding, as lint does. Exit status 1 if any file has an error.
 *   lint-mistake-families FILE --published-folder FOLDER
 *     Lint the mistake-families file (schema/mistakeFamilies.schema.json; docs/schema-design.md
 *     §6.2) against the misconception tags of every reaction file anywhere under FOLDER. Prints one
 *     line per lint finding, as lint does. Exit status 1 if it has an error.
 *   lint-master FOLDER --queue FILE --published-folder FOLDER
 *     Lint every Master challenge file (*.json) in the folder and the queue file
 *     (schema/masterChallenge.schema.json, schema/masterQueue.schema.json; docs/schema-design.md
 *     §6.3) against the reaction files anywhere under the published folder. Prints one line per
 *     lint finding, as lint does. Exit status 1 if any file has an error.
 * A malformed command prints the usage and exits with 2.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { loadChemistryToolkit } from "../../chemistryToolkit/chemistryToolkit.js";
import { seedMissingCoordinates } from "../../chemistryToolkit/coordinateSeeding.js";
import type { LintFinding } from "../findings/lintFindings.js";
import { lintReaction } from "../rules/reactionLint.js";
import { lintTrackFile, publishedReactionSlugsInFolder } from "../tracks/trackFileLint.js";
import {
  lintMistakeFamiliesFile,
  publishedMisconceptionTagsInFolder,
} from "../mistakeFamilies/mistakeFamilyFileLint.js";
import { lintMasterFolder } from "../masterChallenges/masterFolderLint.js";
import { isRecord } from "../../../core/jsonValues/jsonValues.js";

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1; // an error-level finding, or a file that is not JSON
const EXIT_MALFORMED_COMMAND = 2;
const USAGE = [
  "usage: reaction-linting lint FILE... [--json]",
  "       reaction-linting seed-coordinates FILE...",
  "       reaction-linting lint-tracks FILE... --published-folder FOLDER",
  "       reaction-linting lint-mistake-families FILE --published-folder FOLDER",
  "       reaction-linting lint-master FOLDER --queue FILE --published-folder FOLDER",
].join("\n");

type PrintLine = (line: string) => void;

interface LintReport {
  readonly reactionFile: string;
  readonly lintFindings: readonly LintFinding[];
  readonly errorCount: number;
  readonly warningCount: number;
}

/** The parsed file, or the reason it cannot be read. */
function readReactionFile(reactionPath: string): Record<string, unknown> | Error {
  try {
    const document: unknown = JSON.parse(readFileSync(reactionPath, "utf-8"));
    return isRecord(document) ? document : new Error("the file does not hold a JSON object");
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

async function lintReport(reactionPath: string): Promise<LintReport> {
  const document = readReactionFile(reactionPath);
  const lintFindings: LintFinding[] =
    document instanceof Error
      ? [
          {
            lintRuleId: "file-not-readable",
            lintLevel: "error",
            instancePath: "",
            message: document.message,
          },
        ]
      : lintReaction(document, await loadChemistryToolkit());
  const countOf = (level: string): number =>
    lintFindings.filter((finding) => finding.lintLevel === level).length;
  return {
    reactionFile: reactionPath,
    lintFindings,
    errorCount: countOf("error"),
    warningCount: countOf("warning"),
  };
}

/** "<file>: <level> <rule id> at <instance path>: <message>". */
function findingLine(filePath: string, finding: LintFinding): string {
  return (
    `${filePath}: ${finding.lintLevel} ${finding.lintRuleId} at ` +
    `${finding.instancePath || "/"}: ${finding.message}`
  );
}

async function runLint(
  reactionPaths: readonly string[],
  printJson: boolean,
  printLine: PrintLine,
): Promise<number> {
  const reports: LintReport[] = [];
  for (const reactionPath of reactionPaths) {
    reports.push(await lintReport(reactionPath));
  }
  if (printJson) {
    printLine(JSON.stringify(reports, null, 2));
  } else {
    for (const report of reports) {
      for (const finding of report.lintFindings) {
        printLine(findingLine(report.reactionFile, finding));
      }
    }
  }
  return reports.some((report) => report.errorCount > 0) ? EXIT_FAILURE : EXIT_SUCCESS;
}

async function runSeedCoordinates(
  reactionPaths: readonly string[],
  printLine: PrintLine,
): Promise<number> {
  const toolkit = await loadChemistryToolkit();
  let exitStatus = EXIT_SUCCESS;
  for (const reactionPath of reactionPaths) {
    const document = readReactionFile(reactionPath);
    if (document instanceof Error) {
      printLine(`${reactionPath}: error file-not-readable: ${document.message}`);
      exitStatus = EXIT_FAILURE;
      continue;
    }
    const seededStateIds = seedMissingCoordinates(document, toolkit);
    if (seededStateIds.length > 0) {
      writeFileSync(reactionPath, `${JSON.stringify(document, null, 2)}\n`, "utf-8");
      printLine(`${reactionPath}: seeded ${seededStateIds.join(", ")}`);
    }
  }
  return exitStatus;
}

/**
 * The file paths and published folder of lint-tracks or lint-mistake-families, or undefined if
 * malformed (no file, no --published-folder, or more files than `maximumFileCount`).
 */
function parsedFilesAndPublishedFolder(
  argumentTexts: readonly string[],
  maximumFileCount: number,
): { filePaths: string[]; publishedFolder: string } | undefined {
  try {
    const { positionals, values } = parseArgs({
      args: [...argumentTexts],
      allowPositionals: true,
      options: { "published-folder": { type: "string" } },
    });
    const publishedFolder = values["published-folder"];
    const fileCountAllowed = positionals.length > 0 && positionals.length <= maximumFileCount;
    return fileCountAllowed && publishedFolder !== undefined
      ? { filePaths: positionals, publishedFolder }
      : undefined;
  } catch {
    return undefined;
  }
}

/** Prints each finding of a file; returns EXIT_FAILURE if any is an error, else EXIT_SUCCESS. */
function printedFindingsStatus(
  filePath: string,
  findings: readonly LintFinding[],
  printLine: PrintLine,
): number {
  for (const finding of findings) {
    printLine(findingLine(filePath, finding));
  }
  return findings.some((finding) => finding.lintLevel === "error") ? EXIT_FAILURE : EXIT_SUCCESS;
}

function runLintTracks(argumentTexts: readonly string[], printLine: PrintLine): number {
  const command = parsedFilesAndPublishedFolder(argumentTexts, Number.POSITIVE_INFINITY);
  if (command === undefined) {
    printLine(USAGE);
    return EXIT_MALFORMED_COMMAND;
  }
  const publishedReactionSlugs = publishedReactionSlugsInFolder(command.publishedFolder);
  const statuses = command.filePaths.map((trackPath) =>
    printedFindingsStatus(
      trackPath,
      lintTrackFile(trackPath, publishedReactionSlugs).lintFindings,
      printLine,
    ),
  );
  return Math.max(EXIT_SUCCESS, ...statuses);
}

function runLintMistakeFamilies(argumentTexts: readonly string[], printLine: PrintLine): number {
  const onlyOneFile = 1; // the site has one mistake-families file
  const command = parsedFilesAndPublishedFolder(argumentTexts, onlyOneFile);
  const mistakeFamiliesPath = command?.filePaths[0];
  if (command === undefined || mistakeFamiliesPath === undefined) {
    printLine(USAGE);
    return EXIT_MALFORMED_COMMAND;
  }
  const publishedMisconceptionTags = publishedMisconceptionTagsInFolder(command.publishedFolder);
  return printedFindingsStatus(
    mistakeFamiliesPath,
    lintMistakeFamiliesFile(mistakeFamiliesPath, publishedMisconceptionTags),
    printLine,
  );
}

/** The folders and queue of lint-master, or undefined if malformed. */
function parsedLintMaster(
  argumentTexts: readonly string[],
): { masterFolder: string; queuePath: string; publishedFolder: string } | undefined {
  try {
    const { positionals, values } = parseArgs({
      args: [...argumentTexts],
      allowPositionals: true,
      options: { queue: { type: "string" }, "published-folder": { type: "string" } },
    });
    const [masterFolder] = positionals;
    const { queue: queuePath, "published-folder": publishedFolder } = values;
    return positionals.length === 1 &&
      masterFolder !== undefined &&
      queuePath !== undefined &&
      publishedFolder !== undefined
      ? { masterFolder, queuePath, publishedFolder }
      : undefined;
  } catch {
    return undefined;
  }
}

function runLintMaster(argumentTexts: readonly string[], printLine: PrintLine): number {
  const command = parsedLintMaster(argumentTexts);
  if (command === undefined) {
    printLine(USAGE);
    return EXIT_MALFORMED_COMMAND;
  }
  const lint = lintMasterFolder(
    command.masterFolder,
    command.queuePath,
    publishedReactionSlugsInFolder(command.publishedFolder),
  );
  const statuses = [...lint.filePathToFindings].map(([filePath, findings]) =>
    printedFindingsStatus(filePath, findings, printLine),
  );
  return Math.max(EXIT_SUCCESS, ...statuses);
}

/** Run one command; returns the exit status. */
export async function runReactionLinting(
  argumentTexts: readonly string[],
  printLine: PrintLine,
): Promise<number> {
  const [command, ...rest] = argumentTexts;
  if (command === "lint-tracks") {
    return runLintTracks(rest, printLine);
  }
  if (command === "lint-mistake-families") {
    return runLintMistakeFamilies(rest, printLine);
  }
  if (command === "lint-master") {
    return runLintMaster(rest, printLine);
  }
  const options = rest.filter((text) => text.startsWith("--"));
  const reactionPaths = rest.filter((text) => !text.startsWith("--"));
  const knownOptions = command === "lint" ? ["--json"] : [];
  const wellFormed =
    (command === "lint" || command === "seed-coordinates") &&
    reactionPaths.length > 0 &&
    options.every((option) => knownOptions.includes(option));
  if (!wellFormed) {
    printLine(USAGE);
    return EXIT_MALFORMED_COMMAND;
  }
  return command === "lint"
    ? runLint(reactionPaths, options.includes("--json"), printLine)
    : runSeedCoordinates(reactionPaths, printLine);
}
