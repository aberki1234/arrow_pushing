/**
 * Starter decks in the catalogue (SPEC §5, "Decks"). The build reads content/starterDecks.json
 * (--starter-decks), checks it against its schema and the published reactions, and copies the
 * decks into catalogue.json as `starterDecks`. Any problem refuses the build.
 */
import { readFileSync } from "node:fs";
import {
  type StarterDeck,
  type StarterDecksDocument,
  starterDeckSchemaViolations,
} from "../../../core/starterDeckFiles/starterDeckFiles.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";

/** What is wrong with the document, for people; empty when nothing is. */
export function starterDeckProblems(
  document: unknown,
  publishedReactionSlugs: ReadonlySet<string>,
): string[] {
  const violations = starterDeckSchemaViolations(document);
  if (violations.length > 0) {
    return violations.map(
      (violation) => `at ${violation.instancePath || "/"}: ${violation.message}`,
    );
  }
  const seenSlugs = new Set<string>();
  return (document as StarterDecksDocument).starterDecks.flatMap((deck) => {
    const where = `starter deck ${deck.starterDeckSlug}`;
    const repeated = seenSlugs.has(deck.starterDeckSlug)
      ? [`${where}: the slug is used twice`]
      : [];
    seenSlugs.add(deck.starterDeckSlug);
    const unpublished = deck.reactionSlugs
      .filter((reactionSlug) => !publishedReactionSlugs.has(reactionSlug))
      .map((reactionSlug) => `${where}: ${reactionSlug} is not a published reaction`);
    return [...repeated, ...unpublished];
  });
}

/**
 * The starter decks of the file. Throws CatalogueBuildError starter-decks-not-valid when it
 * cannot be read or has a problem.
 */
export function readStarterDecksFile(
  starterDecksPath: string,
  publishedReactionSlugs: ReadonlySet<string>,
): readonly StarterDeck[] {
  let document: unknown;
  try {
    document = JSON.parse(readFileSync(starterDecksPath, "utf-8"));
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new CatalogueBuildError("starter-decks-not-valid", `${starterDecksPath}: ${reason}`);
  }
  const problems = starterDeckProblems(document, publishedReactionSlugs);
  if (problems.length > 0) {
    throw new CatalogueBuildError(
      "starter-decks-not-valid",
      `${starterDecksPath}: ${String(problems.length)} problem(s), the first ${problems[0] ?? ""}`,
    );
  }
  return (document as StarterDecksDocument).starterDecks;
}
