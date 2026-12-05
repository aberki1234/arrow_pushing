/**
 * The catalogue build's command line, run with `npx tsx
 * src/tooling/catalogueBuilding/shell/runFromShell.ts`.
 *
 * Command
 *   build FILE... --out FOLDER (--previous-catalogue FILE | --start-new-calendar)
 *         [--tracks-folder FOLDER] [--mistake-families FILE] [--starter-decks FILE]
 *         [--start-here FILE] [--master-folder FOLDER [--master-queue FILE]]
 *         [--build-date YYYY-MM-DD] [--built-at YYYY-MM-DDTHH:MM:SSZ]
 *     Read and lint the published reaction files, check them against the previous catalogue,
 *     extend the daily calendar and write catalogue.json plus r/<slug>/<version>.<hash>.json into
 *     FOLDER (new or empty). Lint warnings are printed. Exit status 1 with
 *     "error <error code>: <message>" if the build refuses; nothing is written then.
 *     --tracks-folder: the Learn track files (*.json, figures beside them), linted and compiled
 *     into the catalogue's tracks; figures are copied to t/<track slug>/. Without it, or if the
 *     folder does not exist, the catalogue has no tracks.
 *     --mistake-families: content/mistakeFamilies.json (docs/schema-design.md §6.2), linted against
 *     the tags of the given reactions (an error refuses the build); the catalogue then lists the
 *     families and maps each entry's misconception ids to them. Without it, it has neither.
 *     --starter-decks: content/starterDecks.json (SPEC §5, "Decks"), checked against its schema
 *     and the given reactions (a problem refuses the build) and copied into the catalogue as
 *     starterDecks. Without it, the catalogue has none.
 *     --start-here: content/startHere.json (SPEC §5, "Start here"), checked against its schema,
 *     the given reactions, the starter decks and the tracks (a problem refuses the build) and
 *     copied into the catalogue as startHere. Without it, the catalogue has none.
 *     --master-folder: the Master challenge files (content/master/, figures beside them) and
 *     --master-queue: their queue (content/masterQueue.json; docs/schema-design.md §6.3), linted
 *     (an error refuses the build). The weeks that have started are frozen, the rest of the queue
 *     is kept in order, and figures are copied to m/<challenge slug>/. A warning is printed when
 *     fewer than 4 challenges are left unshown. Without it, the catalogue has no Master.
 *     --build-date and --built-at default to the current UTC date and time.
 * A malformed command prints the usage and exits with 2.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { loadChemistryToolkit } from "../../chemistryToolkit/chemistryToolkit.js";
import { assembleCatalogue } from "../assembly/catalogueAssembly.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";
import {
  checkVersionNumbering,
  type PublishedVersion,
  readPublishedVersion,
  supersededVersionPaths,
} from "../assembly/publishedVersions.js";
import { checkOutputFolderUsable, writeSite } from "../output/siteWriting.js";
import { compileTracks, readTrackFolder } from "../assembly/trackCompiling.js";
import { readMistakeFamiliesFile } from "../assembly/mistakeFamilyCompiling.js";
import { readStarterDecksFile } from "../assembly/starterDeckCompiling.js";
import { readStartHereFile } from "../assembly/startHereCompiling.js";
import type { StarterDeck } from "../../../core/starterDeckFiles/starterDeckFiles.js";
import type { StartHere } from "../../../core/startHereFiles/startHereFiles.js";
import { addWeeks, masterWeekStartOf } from "../../../core/catalogue/masterCalendar.js";
import { readCatalogue } from "../../../core/catalogue/catalogueReading.js";
import {
  MASTER_QUEUE_LOW_WARNING_COUNT,
  type MasterCatalogueFields,
  debriefFigureCopies,
  masterCatalogueFields,
  masterWithheldReactionSlugs,
  type MasterWithheldReactionSlugs,
  readMasterFiles,
} from "../assembly/masterCompiling.js";
import type { ConceptFigureCopy } from "../assembly/trackCompiling.js";

const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1; // the build refused
const EXIT_MALFORMED_COMMAND = 2;
const USAGE =
  "usage: catalogue-building build FILE... --out FOLDER " +
  "(--previous-catalogue FILE | --start-new-calendar)\n" +
  "       [--tracks-folder FOLDER] [--mistake-families FILE] [--starter-decks FILE]\n" +
  "       [--start-here FILE] [--master-folder FOLDER [--master-queue FILE]]\n" +
  "       [--build-date YYYY-MM-DD] [--built-at YYYY-MM-DDTHH:MM:SSZ]";
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MOMENT_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

type PrintLine = (line: string) => void;

interface BuildCommand {
  readonly reactionPaths: readonly string[];
  readonly outputFolder: string;
  /** undefined: start a new calendar. */
  readonly previousCataloguePath: string | undefined;
  /** undefined: no tracks. */
  readonly tracksFolder: string | undefined;
  /** undefined: no mistake families. */
  readonly mistakeFamiliesPath: string | undefined;
  /** undefined: no starter decks. */
  readonly starterDecksPath: string | undefined;
  /** undefined: no Start here. */
  readonly startHerePath: string | undefined;
  readonly masterFolder: string | undefined;
  readonly masterQueuePath: string | undefined;
  readonly buildDate: string | undefined;
  readonly builtAt: string | undefined;
}

/** Every misconception tag of every given version (a run of an older version still names them). */
function misconceptionTagsOf(publishedVersions: readonly PublishedVersion[]): Set<string> {
  return new Set(
    publishedVersions.flatMap((version) =>
      Object.values(version.reactionDocument.stateIdToState).flatMap((state) =>
        (state.misconceptions ?? []).flatMap((misconception) =>
          misconception.misconceptionTag === undefined ? [] : [misconception.misconceptionTag],
        ),
      ),
    ),
  );
}

/** The moment as "YYYY-MM-DDTHH:MM:SSZ" in UTC, or "" for text that is no moment. */
function utcSecondText(momentText: string): string {
  const moment = new Date(momentText);
  return Number.isNaN(moment.getTime()) ? "" : `${moment.toISOString().slice(0, 19)}Z`;
}

/** "YYYY-MM-DD" naming a real day ("2026-02-30" does not). */
function isRealDate(text: string): boolean {
  return DATE_PATTERN.test(text) && utcSecondText(`${text}T00:00:00Z`).startsWith(text);
}

/** "YYYY-MM-DDTHH:MM:SSZ" naming a real moment. */
function isRealMoment(text: string): boolean {
  return MOMENT_PATTERN.test(text) && utcSecondText(text) === text;
}

const BUILD_OPTIONS = {
  out: { type: "string" },
  "previous-catalogue": { type: "string" },
  "start-new-calendar": { type: "boolean" },
  "tracks-folder": { type: "string" },
  "mistake-families": { type: "string" },
  "starter-decks": { type: "string" },
  "start-here": { type: "string" },
  "master-folder": { type: "string" },
  "master-queue": { type: "string" },
  "build-date": { type: "string" },
  "built-at": { type: "string" },
} as const;

/** --build-date and --built-at, when given, name a real date and moment. */
function timesWellFormed(buildDate: string | undefined, builtAt: string | undefined): boolean {
  return (
    (buildDate === undefined || isRealDate(buildDate)) &&
    (builtAt === undefined || isRealMoment(builtAt))
  );
}

/** The build command, or undefined if the arguments are malformed. */
function parsedBuildCommand(argumentTexts: readonly string[]): BuildCommand | undefined {
  let parsed;
  try {
    parsed = parseArgs({
      args: [...argumentTexts],
      allowPositionals: true,
      options: BUILD_OPTIONS,
    });
  } catch {
    return undefined;
  }
  const [command, ...reactionPaths] = parsed.positionals;
  const { values } = parsed;
  const startsNewCalendar = values["start-new-calendar"] === true;
  const wellFormed =
    command === "build" &&
    reactionPaths.length > 0 &&
    values.out !== undefined &&
    startsNewCalendar !== (values["previous-catalogue"] !== undefined) &&
    (values["master-queue"] === undefined || values["master-folder"] !== undefined) &&
    timesWellFormed(values["build-date"], values["built-at"]);
  if (!wellFormed || values.out === undefined) {
    return undefined;
  }
  return {
    reactionPaths,
    outputFolder: values.out,
    previousCataloguePath: values["previous-catalogue"],
    tracksFolder: values["tracks-folder"],
    mistakeFamiliesPath: values["mistake-families"],
    starterDecksPath: values["starter-decks"],
    startHerePath: values["start-here"],
    masterFolder: values["master-folder"],
    masterQueuePath: values["master-queue"],
    buildDate: values["build-date"],
    builtAt: values["built-at"],
  };
}

function readPreviousCatalogue(cataloguePath: string): unknown {
  try {
    return JSON.parse(readFileSync(cataloguePath, "utf-8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CatalogueBuildError("previous-catalogue-not-readable", `${cataloguePath}: ${reason}`);
  }
}

/**
 * Every file read and linted; lint warnings (and a superseded version's lint errors) are printed
 * as the linter prints them.
 */
async function readPublishedVersions(
  reactionPaths: readonly string[],
  printLine: PrintLine,
): Promise<PublishedVersion[]> {
  const toolkit = await loadChemistryToolkit();
  const superseded = supersededVersionPaths(reactionPaths);
  const publishedVersions = reactionPaths.map((reactionPath) => {
    const { publishedVersion, lintWarnings } = readPublishedVersion(reactionPath, toolkit, {
      superseded: superseded.has(reactionPath),
    });
    for (const finding of lintWarnings) {
      printLine(
        `${reactionPath}: ${finding.lintLevel} ${finding.lintRuleId} at ` +
          `${finding.instancePath || "/"}: ${finding.message}`,
      );
    }
    return publishedVersion;
  });
  checkVersionNumbering(publishedVersions);
  return publishedVersions;
}

/**
 * The starter decks and Start here (SPEC §5), each only when its file is given; Start here may
 * name only the starter decks and tracks of this build.
 */
function readReadyMadeContent(
  command: BuildCommand,
  publishedReactionSlugs: ReadonlySet<string>,
  tracks: readonly { readonly trackSlug: string }[],
): { starterDecks?: readonly StarterDeck[]; startHere?: StartHere } {
  const starterDecks =
    command.starterDecksPath === undefined
      ? undefined
      : readStarterDecksFile(command.starterDecksPath, publishedReactionSlugs);
  const startHere =
    command.startHerePath === undefined
      ? undefined
      : readStartHereFile(command.startHerePath, {
          publishedReactionSlugs,
          starterDeckSlugs: new Set((starterDecks ?? []).map((deck) => deck.starterDeckSlug)),
          trackSlugs: new Set(tracks.map((track) => track.trackSlug)),
        });
  return {
    ...(starterDecks === undefined ? {} : { starterDecks }),
    ...(startHere === undefined ? {} : { startHere }),
  };
}

/**
 * The catalogue's Master fields and debrief figures, when --master-folder is given. The previous
 * catalogue has been checked against its schema by then.
 */
function readMaster(
  command: BuildCommand,
  publishedVersions: readonly PublishedVersion[],
  previousCatalogue: unknown,
  buildDate: string,
  printLine: PrintLine,
): {
  fields?: MasterCatalogueFields;
  withheld?: MasterWithheldReactionSlugs;
  figureCopies: ConceptFigureCopy[];
} {
  if (command.masterFolder === undefined) {
    return { figureCopies: [] };
  }
  const masterFiles = readMasterFiles(
    command.masterFolder,
    command.masterQueuePath ?? "",
    new Set(publishedVersions.map((version) => version.reactionSlug)),
    printLine,
  );
  const fields = masterCatalogueFields(
    masterFiles,
    publishedVersions,
    previousCatalogue === undefined ? undefined : readCatalogue(previousCatalogue),
    buildDate,
  );
  const unshownCount = fields.unshownMasterChallengeSlugs.length;
  if (unshownCount < MASTER_QUEUE_LOW_WARNING_COUNT) {
    const lastWeek = addWeeks(masterWeekStartOf(new Date(`${buildDate}T00:00:00Z`)), unshownCount);
    printLine(
      `warning: ${String(unshownCount)} Master challenge(s) left in the queue; ` +
        `weeks run out after ${lastWeek}`,
    );
  }
  return {
    fields,
    withheld: masterWithheldReactionSlugs(masterFiles, fields, buildDate),
    figureCopies: debriefFigureCopies(masterFiles, fields.masterChallenges),
  };
}

/** Every check runs before the first file is written, so a refused build writes nothing. */
async function runBuild(command: BuildCommand, printLine: PrintLine): Promise<void> {
  checkOutputFolderUsable(command.outputFolder);
  const previousCatalogue =
    command.previousCataloguePath === undefined
      ? undefined
      : readPreviousCatalogue(command.previousCataloguePath);
  const publishedVersions = await readPublishedVersions(command.reactionPaths, printLine);
  const now = utcSecondText(new Date().toISOString());
  const buildDate = command.buildDate ?? now.slice(0, 10);
  const builtAt = command.builtAt ?? now;
  const publishedReactionSlugs = new Set(publishedVersions.map((version) => version.reactionSlug));
  const { trackDocuments, conceptFigureCopies } =
    command.tracksFolder === undefined
      ? { trackDocuments: [], conceptFigureCopies: [] }
      : readTrackFolder(command.tracksFolder, publishedReactionSlugs, printLine);
  const tracks = compileTracks(trackDocuments, publishedReactionSlugs);
  const mistakeFamilies =
    command.mistakeFamiliesPath === undefined
      ? undefined
      : readMistakeFamiliesFile(
          command.mistakeFamiliesPath,
          misconceptionTagsOf(publishedVersions),
          printLine,
        );
  const master = readMaster(command, publishedVersions, previousCatalogue, buildDate, printLine);
  const catalogue = assembleCatalogue(publishedVersions, previousCatalogue, buildDate, builtAt, {
    tracks,
    mistakeFamilies,
    masterWithheld: master.withheld,
  });
  const readyMadeContent = readReadyMadeContent(command, publishedReactionSlugs, tracks);
  writeSite(
    command.outputFolder,
    { ...catalogue, ...readyMadeContent, ...master.fields },
    publishedVersions,
    [...conceptFigureCopies, ...master.figureCopies],
  );
}

/** Run one command; returns the exit status. */
export async function runCatalogueBuilding(
  argumentTexts: readonly string[],
  printLine: PrintLine,
): Promise<number> {
  const command = parsedBuildCommand(argumentTexts);
  if (command === undefined) {
    printLine(USAGE);
    return EXIT_MALFORMED_COMMAND;
  }
  try {
    await runBuild(command, printLine);
  } catch (error) {
    if (error instanceof CatalogueBuildError) {
      printLine(`error ${error.errorCode}: ${error.message}`);
      return EXIT_FAILURE;
    }
    throw error;
  }
  return EXIT_SUCCESS;
}
