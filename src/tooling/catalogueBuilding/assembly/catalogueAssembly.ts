/**
 * Assemble catalogue.json from the published versions and the previous catalogue.
 *
 * Steps
 *   1. checkAgainstPreviousCatalogue(): every version the previous catalogue lists is still given,
 *      with the same content hash, and every calendar ref names a given version.
 *   2. catalogueEntries(): one entry per slug, sorted by slug, read from its latest version.
 *   3. eligibleVersionRefs(): the latest version of each slug whose latest version is
 *      dailyPuzzleEligible.
 *   4. assembleCatalogue(): all of the above plus the extended daily calendar (dailyCalendar),
 *      and each showcased track's product (withShowcaseProducts).
 *
 * An entry and a track carry what their cards draw (item 11): the conditions, the start state
 * and, for a track's showcase, the state where the preferred route ends.
 */
import {
  type Catalogue,
  type CatalogueEntry,
  type CatalogueTrack,
  type SchemeState,
  catalogueSchemaViolations,
} from "../../../core/catalogue/catalogueReading.js";
import { endOfPreferredRoute } from "../../../core/reactionFiles/preferredRoute.js";
import type { ReactionFile } from "../../../core/reactionFiles/reactionFile.js";
import { CatalogueBuildError } from "../naming/catalogueBuildErrors.js";
import { appendedDailyCalendar } from "../naming/dailyCalendar.js";
import type { PublishedVersion } from "./publishedVersions.js";
import {
  reactionVersionRef,
  splitReactionVersionRef,
} from "../../../core/catalogue/reactionVersionRefs.js";
import type { MistakeFamiliesDocument } from "../../../core/mistakeFamilyFiles/mistakeFamilySchemaViolations.js";
import {
  catalogueMistakeFamiliesOf,
  misconceptionIdToMistakeFamilySlugOf,
  tagToMistakeFamilySlugOf,
} from "./mistakeFamilyCompiling.js";

const CATALOGUE_FORMAT_VERSION = 1;

/** A catalogue as the build writes it (and reads back from the previous build). */
export type BuiltCatalogue = Omit<Catalogue, "formatVersion"> & { readonly formatVersion: number };

function compareText(first: string, second: string): number {
  if (first === second) {
    return 0;
  }
  return first < second ? -1 : 1;
}

/**
 * The JSON pointer of every place the catalogue breaks schema/catalogue.schema.json, sorted and
 * without repeats; empty if it is valid.
 */
export function catalogueSchemaViolationPaths(catalogue: unknown): string[] {
  const paths = catalogueSchemaViolations(catalogue).map((violation) => violation.instancePath);
  return [...new Set(paths)].sort(compareText);
}

function refToContentHash(publishedVersions: readonly PublishedVersion[]): Map<string, string> {
  return new Map(
    publishedVersions.map((version) => [
      reactionVersionRef(version.reactionSlug, version.reactionVersion),
      version.contentHash,
    ]),
  );
}

/**
 * Throws CatalogueBuildError published-version-missing, content-hash-changed or
 * calendar-ref-not-published. The previous catalogue must already be schema-valid.
 */
export function checkAgainstPreviousCatalogue(
  previousCatalogue: BuiltCatalogue,
  publishedVersions: readonly PublishedVersion[],
): void {
  const givenRefToHash = refToContentHash(publishedVersions);
  for (const entry of previousCatalogue.reactions) {
    for (const [versionText, previousHash] of Object.entries(entry.reactionVersionToContentHash)) {
      const versionRef = reactionVersionRef(entry.reactionSlug, Number(versionText));
      const givenHash = givenRefToHash.get(versionRef);
      if (givenHash === undefined) {
        throw new CatalogueBuildError(
          "published-version-missing",
          `${versionRef} was published in the previous catalogue but is not given`,
        );
      }
      if (givenHash !== previousHash) {
        throw new CatalogueBuildError(
          "content-hash-changed",
          `${versionRef} differs from the published version (content hash ` +
            `${previousHash.slice(0, 8)}… now ${givenHash.slice(0, 8)}…); a published version ` +
            "never changes: publish a new version instead",
        );
      }
    }
  }
  for (const [dateText, versionRef] of Object.entries(
    previousCatalogue.dateToDailyReactionVersionRef,
  )) {
    if (!givenRefToHash.has(versionRef)) {
      throw new CatalogueBuildError(
        "calendar-ref-not-published",
        `the daily calendar plays ${versionRef} on ${dateText}, which is not given`,
      );
    }
  }
}

/** The latest version of each slug, sorted by slug. */
export function latestVersions(publishedVersions: readonly PublishedVersion[]): PublishedVersion[] {
  const slugToLatest = new Map<string, PublishedVersion>();
  for (const version of publishedVersions) {
    const latest = slugToLatest.get(version.reactionSlug);
    if (latest === undefined || version.reactionVersion > latest.reactionVersion) {
      slugToLatest.set(version.reactionSlug, version);
    }
  }
  return [...slugToLatest.values()].sort((first, second) =>
    compareText(first.reactionSlug, second.reactionSlug),
  );
}

/** The drawing fields of the file's state `stateId`, or null if it has no such state. */
function schemeStateOf(reactionFile: ReactionFile, stateId: string): SchemeState | null {
  const state = reactionFile.stateIdToState[stateId];
  if (state === undefined) {
    return null;
  }
  const { mappedSmiles, mapNumberToCoordinates, bondToWedgeStyle } = state;
  return {
    mappedSmiles,
    mapNumberToCoordinates,
    ...(bondToWedgeStyle === undefined ? {} : { bondToWedgeStyle }),
  };
}

/** Where the file's preferred route ends, as a card draws it; null if that state is missing. */
export function preferredProductStateOf(reactionFile: ReactionFile): SchemeState | null {
  return schemeStateOf(reactionFile, endOfPreferredRoute(reactionFile));
}

/** What the reaction's card draws: the conditions, the start state, the abbreviated groups. */
function schemeFieldsOf(
  reactionFile: ReactionFile,
): Pick<CatalogueEntry, "conditionsLabel" | "startState" | "abbreviatedGroups"> {
  const startState = schemeStateOf(reactionFile, reactionFile.startStateId);
  const groups = reactionFile.abbreviatedGroups;
  return {
    conditionsLabel: reactionFile.conditionsLabel,
    ...(startState === null ? {} : { startState }),
    ...(groups === undefined ? {} : { abbreviatedGroups: groups }),
  };
}

/**
 * One entry per slug, sorted by slug; its texts and facets come from the latest version. With
 * `tagToMistakeFamilySlug`, each entry also maps its misconception ids to mistake families.
 */
export function catalogueEntries(
  publishedVersions: readonly PublishedVersion[],
  tagToMistakeFamilySlug?: ReadonlyMap<string, string>,
): CatalogueEntry[] {
  return latestVersions(publishedVersions).map((latest) => {
    const versionToHash = Object.fromEntries(
      publishedVersions
        .filter((version) => version.reactionSlug === latest.reactionSlug)
        .sort((first, second) => first.reactionVersion - second.reactionVersion)
        .map((version) => [String(version.reactionVersion), version.contentHash]),
    );
    const document = latest.reactionDocument;
    return {
      reactionSlug: latest.reactionSlug,
      latestReactionVersion: latest.reactionVersion,
      reactionVersionToContentHash: versionToHash,
      title: document.title,
      subtitle: document.subtitle ?? null,
      reactionClasses: [...document.reactionClasses],
      difficultyTier: document.difficultyTier,
      dailyPuzzleEligible: document.dailyPuzzleEligible,
      ...schemeFieldsOf(document),
      ...(tagToMistakeFamilySlug === undefined
        ? {}
        : {
            misconceptionIdToMistakeFamilySlug: misconceptionIdToMistakeFamilySlugOf(
              document,
              tagToMistakeFamilySlug,
            ),
          }),
    };
  });
}

/**
 * Each track with a showcase gains `showcaseProductState`: where the preferred route of its
 * reaction's latest version ends.
 */
export function withShowcaseProducts(
  tracks: readonly CatalogueTrack[],
  publishedVersions: readonly PublishedVersion[],
): CatalogueTrack[] {
  const slugToLatest = new Map(
    latestVersions(publishedVersions).map((version) => [version.reactionSlug, version]),
  );
  return tracks.map((track) => {
    const showcase =
      track.showcaseReactionSlug === undefined
        ? undefined
        : slugToLatest.get(track.showcaseReactionSlug);
    if (showcase === undefined) {
      return track;
    }
    const document = showcase.reactionDocument;
    const productState = schemeStateOf(document, endOfPreferredRoute(document));
    return productState === null ? track : { ...track, showcaseProductState: productState };
  });
}

/** The latest version ref of each slug whose latest version is dailyPuzzleEligible, sorted. */
export function eligibleVersionRefs(publishedVersions: readonly PublishedVersion[]): string[] {
  return latestVersions(publishedVersions)
    .filter((latest) => latest.reactionDocument.dailyPuzzleEligible)
    .map((latest) => reactionVersionRef(latest.reactionSlug, latest.reactionVersion));
}

/** The previous catalogue, checked against the schema; throws previous-catalogue-invalid. */
function validPreviousCatalogue(previousCatalogue: unknown): BuiltCatalogue {
  const violationPaths = catalogueSchemaViolationPaths(previousCatalogue);
  if (violationPaths.length > 0) {
    throw new CatalogueBuildError(
      "previous-catalogue-invalid",
      "the previous catalogue breaks schema/catalogue.schema.json at " +
        violationPaths.map((path) => path || "/").join(", "),
    );
  }
  return previousCatalogue as BuiltCatalogue; // valid against the schema just above
}

/** What a catalogue holds beyond its reactions and daily calendar. */
export interface CatalogueContents {
  /** The compiled Learn tracks (trackCompiling.ts); none by default. */
  readonly tracks?: readonly CatalogueTrack[];
  /** The linted content/mistakeFamilies.json; a catalogue without them by default. */
  readonly mistakeFamilies?: MistakeFamiliesDocument | undefined;
  /** The reactions Master keeps back (masterCompiling.ts); none by default. */
  readonly masterWithheld?: MasterWithheld | undefined;
}

/** The reactions Master keeps back from the daily and the catalogue. */
export interface MasterWithheld {
  readonly notForDaily: ReadonlySet<string>;
  readonly leftOut: ReadonlySet<string>;
}

/** The entries without those left out, except those the daily calendar plays. */
function withoutLeftOut(
  entries: CatalogueEntry[],
  leftOut: ReadonlySet<string>,
  dateToRef: Readonly<Record<string, string>>,
): CatalogueEntry[] {
  const dailySlugs = new Set(
    Object.values(dateToRef).map((ref) => splitReactionVersionRef(ref)[0]),
  );
  return entries.filter(
    (entry) => !leftOut.has(entry.reactionSlug) || dailySlugs.has(entry.reactionSlug),
  );
}

/**
 * The new catalogue. `previousCatalogue` undefined starts a new calendar on `buildDate`. Throws
 * CatalogueBuildError (previous-catalogue-invalid, the checks above, or no-eligible-reactions).
 */
export function assembleCatalogue(
  publishedVersions: readonly PublishedVersion[],
  previousCatalogue: unknown,
  buildDate: string,
  builtAt: string,
  { tracks = [], mistakeFamilies, masterWithheld }: CatalogueContents = {},
): BuiltCatalogue {
  let previousDateToRef: Readonly<Record<string, string>> = {};
  if (previousCatalogue !== undefined) {
    const previous = validPreviousCatalogue(previousCatalogue);
    checkAgainstPreviousCatalogue(previous, publishedVersions);
    previousDateToRef = previous.dateToDailyReactionVersionRef;
  }
  const tagToFamily =
    mistakeFamilies === undefined ? undefined : tagToMistakeFamilySlugOf(mistakeFamilies);
  const notForDaily = masterWithheld?.notForDaily ?? new Set<string>();
  const dateToDailyReactionVersionRef = appendedDailyCalendar(
    previousDateToRef,
    eligibleVersionRefs(publishedVersions).filter(
      (ref) => !notForDaily.has(splitReactionVersionRef(ref)[0]),
    ),
    buildDate,
  );
  return {
    formatVersion: CATALOGUE_FORMAT_VERSION,
    builtAt,
    reactions: withoutLeftOut(
      catalogueEntries(publishedVersions, tagToFamily),
      masterWithheld?.leftOut ?? new Set(),
      dateToDailyReactionVersionRef,
    ),
    tracks: withShowcaseProducts(tracks, publishedVersions),
    ...(mistakeFamilies === undefined
      ? {}
      : { mistakeFamilies: catalogueMistakeFamiliesOf(mistakeFamilies) }),
    dateToDailyReactionVersionRef,
  };
}
