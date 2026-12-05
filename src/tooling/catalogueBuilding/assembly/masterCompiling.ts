/**
 * Master in the catalogue (docs/schema-design.md §6.3). The build lints the challenge folder and
 * the queue (masterFolderLint.ts; an error refuses the build, warnings are printed), freezes the
 * weeks that have started (masterCalendarFreezing.ts) and writes every challenge a frozen week
 * or the unshown order needs, each step with the end of its reaction's preferred route. A
 * challenge already shown whose file has gone is carried over from the previous catalogue.
 * Debrief figures are copied to m/<challengeSlug>/figures/.
 */
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  type CatalogueMasterChallenge,
  type Catalogue,
  debriefFigureFilePath,
} from "../../../core/catalogue/catalogueReading.js";
import { lintMasterFolder } from "../../reactionLinting/masterChallenges/masterFolderLint.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";
import { masterCalendarWeeks, masterWeekStartOf } from "../../../core/catalogue/masterCalendar.js";
import { frozenMasterCalendar } from "../naming/masterCalendarFreezing.js";
import { latestVersions, preferredProductStateOf } from "./catalogueAssembly.js";
import type { MasterChallengeDocument } from "../../../core/masterChallengeFiles/masterChallengeFiles.js";
import type { ConceptFigureCopy } from "./trackCompiling.js";
import type { PublishedVersion } from "./publishedVersions.js";

/** Below this many unshown challenges the build prints a warning: time to top up the queue. */
export const MASTER_QUEUE_LOW_WARNING_COUNT = 4;

export interface ReadMasterFiles {
  /** The clean challenge files. */
  readonly challenges: readonly MasterChallengeDocument[];
  /** The queue's slugs, in order ([] without a queue file). */
  readonly queuedChallengeSlugs: readonly string[];
  /** A queued challenge shown for this many consecutive weeks (absent: one). */
  readonly challengeSlugToWeekCount?: Readonly<Record<string, number>>;
  /** The folder the challenge files are in, for their debrief figures. */
  readonly masterFolder: string;
}

export type MasterCatalogueFields = Required<
  Pick<
    Catalogue,
    "masterChallenges" | "weekStartToMasterChallengeSlug" | "unshownMasterChallengeSlugs"
  >
>;

/**
 * The challenge files and queue, linted. A missing folder has no challenges and a missing queue
 * file queues none. Throws CatalogueBuildError master-files-not-valid on any lint error.
 */
export function readMasterFiles(
  masterFolder: string,
  queuePath: string,
  publishedReactionSlugs: ReadonlySet<string>,
  printLine: (line: string) => void,
): ReadMasterFiles {
  if (!existsSync(masterFolder)) {
    return { challenges: [], queuedChallengeSlugs: [], masterFolder };
  }
  const lint = lintMasterFolder(
    masterFolder,
    existsSync(queuePath) ? queuePath : null,
    publishedReactionSlugs,
  );
  let errorCount = 0;
  for (const [filePath, findings] of lint.filePathToFindings) {
    for (const finding of findings) {
      errorCount += finding.lintLevel === "error" ? 1 : 0;
      printLine(
        `${filePath}: ${finding.lintLevel} ${finding.lintRuleId} at ` +
          `${finding.instancePath || "/"}: ${finding.message}`,
      );
    }
  }
  if (errorCount > 0) {
    throw new CatalogueBuildError(
      "master-files-not-valid",
      `the Master files have ${String(errorCount)} lint error(s), printed above`,
    );
  }
  return {
    challenges: lint.challenges,
    queuedChallengeSlugs: lint.queue?.challengeSlugs ?? [],
    ...(lint.queue?.challengeSlugToWeekCount === undefined
      ? {}
      : { challengeSlugToWeekCount: lint.queue.challengeSlugToWeekCount }),
    masterFolder,
  };
}

/** The challenge file as the catalogue holds it: no formatVersion, each step with its product. */
function compiledChallenge(
  challenge: MasterChallengeDocument,
  slugToLatest: ReadonlyMap<string, PublishedVersion>,
): CatalogueMasterChallenge {
  const { challengeSlug, title, goal, targetState, debrief, debriefFigurePaths } = challenge;
  return {
    challengeSlug,
    title,
    goal,
    ...(targetState === undefined ? {} : { targetState }),
    debrief,
    ...(debriefFigurePaths === undefined ? {} : { debriefFigurePaths }),
    steps: challenge.steps.map((step) => {
      const latest = slugToLatest.get(step.reactionSlug);
      const productState =
        latest === undefined ? null : preferredProductStateOf(latest.reactionDocument);
      return productState === null ? step : { ...step, productState };
    }),
  };
}

/**
 * The catalogue's Master fields. `previousCatalogue` is the schema-valid previous build, or
 * undefined for a new calendar. Throws CatalogueBuildError master-challenge-missing when a
 * frozen week's challenge is neither a file nor in the previous catalogue.
 */
export function masterCatalogueFields(
  masterFiles: ReadMasterFiles,
  publishedVersions: readonly PublishedVersion[],
  previousCatalogue: Partial<MasterCatalogueFields> | undefined,
  buildDate: string,
): MasterCatalogueFields {
  const slugToLatest = new Map(
    latestVersions(publishedVersions).map((version) => [version.reactionSlug, version]),
  );
  const slugToReady = new Map(
    masterFiles.challenges
      .filter((challenge) => challenge.steps.every((step) => slugToLatest.has(step.reactionSlug)))
      .map((challenge) => [challenge.challengeSlug, compiledChallenge(challenge, slugToLatest)]),
  );
  const calendar = frozenMasterCalendar(
    previousCatalogue ?? {},
    masterFiles.queuedChallengeSlugs.filter((challengeSlug) => slugToReady.has(challengeSlug)),
    buildDate,
    masterFiles.challengeSlugToWeekCount,
  );
  const neededSlugs = [
    ...Object.keys(calendar.weekStartToMasterChallengeSlug)
      .sort()
      .map((weekStart) => calendar.weekStartToMasterChallengeSlug[weekStart] ?? null),
    ...calendar.unshownMasterChallengeSlugs,
  ].filter((challengeSlug): challengeSlug is string => challengeSlug !== null);
  const masterChallenges = [...new Set(neededSlugs)].map((challengeSlug) => {
    const challenge =
      slugToReady.get(challengeSlug) ??
      previousCatalogue?.masterChallenges?.find(
        (candidate) => candidate.challengeSlug === challengeSlug,
      );
    if (challenge === undefined) {
      throw new CatalogueBuildError(
        "master-challenge-missing",
        `${challengeSlug} was shown in a Master week but is neither a challenge file nor in ` +
          "the previous catalogue",
      );
    }
    return challenge;
  });
  return { ...calendar, masterChallenges };
}

/** The debrief figures of the challenges the catalogue holds whose files were read. */
export function debriefFigureCopies(
  masterFiles: ReadMasterFiles,
  masterChallenges: readonly CatalogueMasterChallenge[],
): ConceptFigureCopy[] {
  const heldSlugs = new Set(masterChallenges.map((challenge) => challenge.challengeSlug));
  return masterFiles.challenges
    .filter((challenge) => heldSlugs.has(challenge.challengeSlug))
    .flatMap((challenge) =>
      (challenge.debriefFigurePaths ?? []).map((figurePath) => ({
        sourcePath: join(masterFiles.masterFolder, figurePath),
        sitePath: debriefFigureFilePath(challenge.challengeSlug, figurePath),
      })),
    );
}

/** The reactions a build keeps back for Master (docs/SPEC.md §1 "Master", owner 2026-12-05). */
export interface MasterWithheldReactionSlugs {
  /** Not picked for new daily puzzles: used by a challenge not yet shown. */
  readonly notForDaily: ReadonlySet<string>;
  /**
   * Left out of the catalogue: used only by challenges not yet shown and not in it (not ready or
   * not queued). A queued challenge's reactions stay in, hidden by the site until their week.
   */
  readonly leftOut: ReadonlySet<string>;
}

function reactionSlugsOf(
  challenges: readonly { readonly steps: readonly { readonly reactionSlug: string }[] }[],
): Set<string> {
  return new Set(
    challenges.flatMap((challenge) => challenge.steps.map((step) => step.reactionSlug)),
  );
}

/** What `fields` and the challenge files keep back in a build on `buildDate`. */
export function masterWithheldReactionSlugs(
  masterFiles: ReadMasterFiles,
  fields: MasterCatalogueFields,
  buildDate: string,
): MasterWithheldReactionSlugs {
  const buildWeekStart = masterWeekStartOf(new Date(`${buildDate}T00:00:00Z`));
  const shown = new Set(
    masterCalendarWeeks(fields, buildWeekStart).map((week) => week.challengeSlug),
  );
  const isShown = (challenge: { readonly challengeSlug: string }): boolean =>
    shown.has(challenge.challengeSlug);
  const publicSlugs = reactionSlugsOf(fields.masterChallenges.filter(isShown));
  const inCatalogue = reactionSlugsOf(fields.masterChallenges);
  const notForDaily = [
    ...reactionSlugsOf([...masterFiles.challenges, ...fields.masterChallenges]),
  ].filter((slug) => !publicSlugs.has(slug));
  return {
    notForDaily: new Set(notForDaily),
    leftOut: new Set(notForDaily.filter((slug) => !inCatalogue.has(slug))),
  };
}
