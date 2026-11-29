/**
 * Mistake families in the catalogue (docs/schema-design.md §6.2; SPEC §1 "Review").
 *
 * The build reads content/mistakeFamilies.json (--mistake-families), lints it against the tags of
 * the published reactions (an error refuses the build; warnings are printed), and then
 *   1. lists the families in the catalogue without their tags (catalogueMistakeFamiliesOf), and
 *   2. gives each entry the map from its latest version's misconception ids to mistake family
 *      slugs (misconceptionIdToMistakeFamilySlugOf), which the Review tab's schedule reads.
 * A misconception whose tag is in no family is left out of the map.
 */
import { readFileSync } from "node:fs";
import type { CatalogueMistakeFamily } from "../../../core/catalogue/catalogueReading.js";
import type { MistakeFamiliesDocument } from "../../../core/mistakeFamilyFiles/mistakeFamilySchemaViolations.js";
import type { ReactionFile } from "../../../core/reactionFiles/reactionFile.js";
import { lintMistakeFamiliesFile } from "../../reactionLinting/mistakeFamilies/mistakeFamilyFileLint.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";

/** Each tag to the slug of the family that lists it. */
export function tagToMistakeFamilySlugOf(document: MistakeFamiliesDocument): Map<string, string> {
  return new Map(
    document.mistakeFamilies.flatMap((family) =>
      family.misconceptionTags.map((tag) => [tag, family.mistakeFamilySlug] as const),
    ),
  );
}

/** The families in their order, without tags; `retested` is written out (default true). */
export function catalogueMistakeFamiliesOf(
  document: MistakeFamiliesDocument,
): CatalogueMistakeFamily[] {
  return document.mistakeFamilies.map((family) => ({
    mistakeFamilySlug: family.mistakeFamilySlug,
    name: family.name,
    rule: family.rule,
    retested: family.retested ?? true,
  }));
}

/** A reaction file's misconception ids to mistake family slugs, for tags in a family. */
export function misconceptionIdToMistakeFamilySlugOf(
  reactionFile: ReactionFile,
  tagToMistakeFamilySlug: ReadonlyMap<string, string>,
): Record<string, string> {
  const idToFamily: Record<string, string> = {};
  for (const state of Object.values(reactionFile.stateIdToState)) {
    for (const misconception of state.misconceptions ?? []) {
      const family = tagToMistakeFamilySlug.get(misconception.misconceptionTag ?? "");
      if (family !== undefined) {
        idToFamily[misconception.misconceptionId] = family;
      }
    }
  }
  return idToFamily;
}

/**
 * The mistake-families file, linted against `publishedMisconceptionTags`. Prints its warnings;
 * throws CatalogueBuildError mistake-families-not-valid if it has a lint error (or cannot be read).
 */
export function readMistakeFamiliesFile(
  mistakeFamiliesPath: string,
  publishedMisconceptionTags: ReadonlySet<string>,
  printLine: (line: string) => void,
): MistakeFamiliesDocument {
  const findings = lintMistakeFamiliesFile(mistakeFamiliesPath, publishedMisconceptionTags);
  const errors = findings.filter((finding) => finding.lintLevel === "error");
  if (errors.length > 0) {
    const firstError = errors[0];
    const firstErrorText =
      `${firstError?.lintRuleId ?? ""} at ${firstError?.instancePath || "/"}: ` +
      (firstError?.message ?? "");
    throw new CatalogueBuildError(
      "mistake-families-not-valid",
      `${mistakeFamiliesPath}: ${String(errors.length)} lint error(s), the first ${firstErrorText}`,
    );
  }
  for (const warning of findings) {
    printLine(
      `${mistakeFamiliesPath}: warning ${warning.lintRuleId} at ${warning.instancePath || "/"}: ` +
        warning.message,
    );
  }
  // Lint-clean, so it is valid against the schema.
  return JSON.parse(readFileSync(mistakeFamiliesPath, "utf-8")) as MistakeFamiliesDocument;
}
