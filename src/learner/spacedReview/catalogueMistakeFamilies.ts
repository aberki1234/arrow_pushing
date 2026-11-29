/**
 * The schedule's mistake-family lookup (spacingSchedule.ts MistakeFamilyLookup), read from the
 * catalogue: its mistakeFamilies and each entry's misconceptionIdToMistakeFamilySlug
 * (docs/schema-design.md §6.2). Only retested families count; a catalogue built without mistake
 * families gives no family to anything, so Review then holds reaction redos only.
 */
import type { Catalogue, CatalogueMistakeFamily } from "../../core/catalogue/catalogueReading.js";
import type { MistakeFamilyLookup, SpacedReviewItem } from "./spacingSchedule.js";

/**
 * The mistake family (retested or not) of a reaction's misconception, or null: the Progress page
 * names recurring mistakes by family.
 */
export function mistakeFamilyOfMisconceptionIn(
  catalogue: Catalogue,
): (reactionSlug: string, misconceptionId: string) => CatalogueMistakeFamily | null {
  const slugToFamily = new Map(
    (catalogue.mistakeFamilies ?? []).map((family) => [family.mistakeFamilySlug, family]),
  );
  return (reactionSlug, misconceptionId) => {
    const entry = catalogue.reactions.find((candidate) => candidate.reactionSlug === reactionSlug);
    const familySlug = entry?.misconceptionIdToMistakeFamilySlug?.[misconceptionId];
    return familySlug === undefined ? null : (slugToFamily.get(familySlug) ?? null);
  };
}

/** Families with at least one mistake retest, every one of them retired, in catalogue order. */
export function beatenMistakeFamilies(
  items: readonly SpacedReviewItem[],
  catalogue: Catalogue,
): CatalogueMistakeFamily[] {
  const retests = items.filter((item) => item.itemKind === "mistakeRetest");
  return (catalogue.mistakeFamilies ?? []).filter((family) => {
    const ofFamily = retests.filter((item) => item.mistakeFamilySlug === family.mistakeFamilySlug);
    return ofFamily.length > 0 && ofFamily.every((item) => item.retired);
  });
}

export function mistakeFamilyLookupOf(catalogue: Catalogue): MistakeFamilyLookup {
  const retestedSlugs = new Set(
    (catalogue.mistakeFamilies ?? [])
      .filter((family) => family.retested)
      .map((family) => family.mistakeFamilySlug),
  );
  const slugToIdToFamily = new Map(
    catalogue.reactions.map((entry) => [
      entry.reactionSlug,
      entry.misconceptionIdToMistakeFamilySlug ?? {},
    ]),
  );
  return {
    mistakeFamilyOfMisconception: (reactionSlug, misconceptionId): string | null => {
      const family = slugToIdToFamily.get(reactionSlug)?.[misconceptionId];
      return family !== undefined && retestedSlugs.has(family) ? family : null;
    },
    mistakeFamiliesServedBy: (reactionSlug) => [
      ...new Set(
        Object.values(slugToIdToFamily.get(reactionSlug) ?? {}).filter((family) =>
          retestedSlugs.has(family),
        ),
      ),
    ],
  };
}
