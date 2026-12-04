/**
 * Start here in the catalogue (SPEC §5, "Start here"). The build reads content/startHere.json
 * (--start-here), checks it against its schema, the published reactions, the starter decks and
 * the tracks, and copies it into catalogue.json as `startHere`. Any problem refuses the build.
 */
import { readFileSync } from "node:fs";
import {
  type StartHere,
  type StartHereDocument,
  type StartHereLevel,
  startHereSchemaViolations,
} from "../../../core/startHereFiles/startHereFiles.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";

/** What the file may name. */
export interface StartHereReferences {
  readonly publishedReactionSlugs: ReadonlySet<string>;
  readonly starterDeckSlugs: ReadonlySet<string>;
  readonly trackSlugs: ReadonlySet<string>;
}

function levelProblems(level: StartHereLevel, references: StartHereReferences): string[] {
  const where = `level ${level.startHereLevelSlug}`;
  const deckProblems = references.starterDeckSlugs.has(level.suggestedStarterDeckSlug)
    ? []
    : [`${where}: ${level.suggestedStarterDeckSlug} is not a starter deck`];
  const trackProblems = references.trackSlugs.has(level.suggestedTrackSlug)
    ? []
    : [`${where}: ${level.suggestedTrackSlug} is not a track`];
  return [...deckProblems, ...trackProblems];
}

/** What is wrong with the document, for people; empty when nothing is. */
export function startHereProblems(document: unknown, references: StartHereReferences): string[] {
  const violations = startHereSchemaViolations(document);
  if (violations.length > 0) {
    return violations.map(
      (violation) => `at ${violation.instancePath || "/"}: ${violation.message}`,
    );
  }
  const { tutorialReactionSlug, levels } = document as StartHereDocument;
  const tutorialProblems = references.publishedReactionSlugs.has(tutorialReactionSlug)
    ? []
    : [`the tutorial: ${tutorialReactionSlug} is not a published reaction`];
  const seenSlugs = new Set<string>();
  const levelsProblems = levels.flatMap((level) => {
    const repeated = seenSlugs.has(level.startHereLevelSlug)
      ? [`level ${level.startHereLevelSlug}: the slug is used twice`]
      : levelProblems(level, references);
    seenSlugs.add(level.startHereLevelSlug);
    return repeated;
  });
  return [...tutorialProblems, ...levelsProblems];
}

/**
 * Start here as the catalogue holds it. Throws CatalogueBuildError start-here-not-valid when the
 * file cannot be read or has a problem.
 */
export function readStartHereFile(
  startHerePath: string,
  references: StartHereReferences,
): StartHere {
  let document: unknown;
  try {
    document = JSON.parse(readFileSync(startHerePath, "utf-8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CatalogueBuildError("start-here-not-valid", `${startHerePath}: ${reason}`);
  }
  const problems = startHereProblems(document, references);
  if (problems.length > 0) {
    throw new CatalogueBuildError(
      "start-here-not-valid",
      `${startHerePath}: ${String(problems.length)} problem(s), the first ${problems[0] ?? ""}`,
    );
  }
  const { tutorialReactionSlug, levels } = document as StartHereDocument;
  return { tutorialReactionSlug, levels };
}
