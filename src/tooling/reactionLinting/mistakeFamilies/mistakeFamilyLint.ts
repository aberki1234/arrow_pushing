/**
 * The mistake-families linter: the rules content/mistakeFamilies.json must keep
 * (schema/mistakeFamilies.schema.json; docs/schema-design.md §6.2; SPEC §1 "Review").
 *
 * Rules, in order
 *   schema-violation                    (error)   the file breaks the schema; nothing else is
 *                                                 checked then.
 *   mistake-family-slug-repeated        (error)   two families share a slug; reported at the
 *                                                 second.
 *   misconception-tag-in-two-families   (error)   a tag is listed by two families; reported at the
 *                                                 second listing.
 *   misconception-tag-in-no-family      (warning) a published reaction uses a tag that no family
 *                                                 lists. A warning, not an error, so that a
 *                                                 contributor's new tag does not block the build:
 *                                                 until it is placed, it makes no mistake retest.
 *   misconception-tag-not-published     (warning) a family lists a tag that no published reaction
 *                                                 uses (renamed or removed since).
 */
import {
  type MistakeFamiliesDocument,
  mistakeFamilySchemaViolations,
} from "../../../core/mistakeFamilyFiles/mistakeFamilySchemaViolations.js";
import { type LintFinding, lintError, lintWarning } from "../findings/lintFindings.js";

function repeatedSlugFindings(document: MistakeFamiliesDocument): LintFinding[] {
  const seenSlugs = new Set<string>();
  const findings: LintFinding[] = [];
  document.mistakeFamilies.forEach((mistakeFamily, familyPosition) => {
    const slug = mistakeFamily.mistakeFamilySlug;
    if (seenSlugs.has(slug)) {
      findings.push(
        lintError(
          "mistake-family-slug-repeated",
          ["mistakeFamilies", familyPosition, "mistakeFamilySlug"],
          `another mistake family is already called ${slug}`,
        ),
      );
    }
    seenSlugs.add(slug);
  });
  return findings;
}

/** Tags listed twice across families, and listed tags that no published reaction uses. */
function listedTagFindings(
  document: MistakeFamiliesDocument,
  publishedMisconceptionTags: ReadonlySet<string>,
): LintFinding[] {
  const tagToFirstFamilySlug = new Map<string, string>();
  const findings: LintFinding[] = [];
  document.mistakeFamilies.forEach((mistakeFamily, familyPosition) => {
    mistakeFamily.misconceptionTags.forEach((tag, tagPosition) => {
      const pathParts = ["mistakeFamilies", familyPosition, "misconceptionTags", tagPosition];
      const firstFamilySlug = tagToFirstFamilySlug.get(tag);
      if (firstFamilySlug !== undefined) {
        findings.push(
          lintError(
            "misconception-tag-in-two-families",
            pathParts,
            `${tag} is already in the mistake family ${firstFamilySlug}`,
          ),
        );
      } else {
        tagToFirstFamilySlug.set(tag, mistakeFamily.mistakeFamilySlug);
      }
      if (!publishedMisconceptionTags.has(tag)) {
        findings.push(
          lintWarning(
            "misconception-tag-not-published",
            pathParts,
            `${tag} is in no published reaction`,
          ),
        );
      }
    });
  });
  return findings;
}

/** One warning per published tag that no family lists, in tag order. */
function unplacedTagFindings(
  document: MistakeFamiliesDocument,
  publishedMisconceptionTags: ReadonlySet<string>,
): LintFinding[] {
  const listedTags = new Set(
    document.mistakeFamilies.flatMap((family) => family.misconceptionTags),
  );
  return [...publishedMisconceptionTags]
    .filter((tag) => !listedTags.has(tag))
    .sort()
    .map((tag) =>
      lintWarning(
        "misconception-tag-in-no-family",
        ["mistakeFamilies"],
        `${tag} is used by a published reaction but is in no mistake family; until it is placed, ` +
          "falling for it makes no mistake retest",
      ),
    );
}

/**
 * Every lint finding of a mistake-families document.
 * `publishedMisconceptionTags`: every misconception tag used by a published reaction file.
 */
export function lintMistakeFamilies(
  mistakeFamiliesDocument: unknown,
  publishedMisconceptionTags: ReadonlySet<string>,
): LintFinding[] {
  const schemaFindings = mistakeFamilySchemaViolations(mistakeFamiliesDocument).map(
    (violation): LintFinding => ({
      lintRuleId: "schema-violation",
      lintLevel: "error",
      instancePath: violation.instancePath,
      message: violation.message,
    }),
  );
  if (schemaFindings.length > 0) {
    return schemaFindings;
  }
  const document = mistakeFamiliesDocument as MistakeFamiliesDocument; // no schema violation above
  return [
    ...repeatedSlugFindings(document),
    ...listedTagFindings(document, publishedMisconceptionTags),
    ...unplacedTagFindings(document, publishedMisconceptionTags),
  ];
}
