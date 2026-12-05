/**
 * Tests for catalogueReading.ts against the shared cases in
 * fixtures/catalogue/catalogue_reading_cases.json (the catalogue build validates the same catalogue
 * and invalid edits with the same schema).
 */
import { expect, test } from "vitest";
import {
  fixtureCaseEntries,
  isRecord,
  readFixtureJson,
  textField,
} from "../../testSupport/fixtureFiles.js";
import {
  catalogueMasterChallenge,
  catalogueSchemaViolations,
  catalogueTracks,
  conceptFigureFilePath,
  dailyReactionVersionRefForDate,
  debriefFigureFilePath,
  localDateText,
  reactionFilePath,
  readCatalogue,
} from "./catalogueReading.js";

const casesFile = "catalogue/catalogue_reading_cases.json";

function exampleCatalogueDocument(): Record<string, unknown> {
  const cases = readFixtureJson(casesFile);
  const catalogueDocument = isRecord(cases) ? cases["catalogue"] : undefined;
  if (!isRecord(catalogueDocument)) {
    throw new Error(`${casesFile} must hold an object under "catalogue"`);
  }
  return catalogueDocument;
}

function nullableTextField(entry: Record<string, unknown>, key: string): string | null {
  return entry[key] === null ? null : textField(entry, key);
}

test("the shared example catalogue is valid", () => {
  expect(catalogueSchemaViolations(exampleCatalogueDocument())).toEqual([]);
});

test.each(fixtureCaseEntries(casesFile, "invalidEdits"))("invalid edit: $caseName", (edit) => {
  const catalogueDocument: unknown = structuredClone(exampleCatalogueDocument());
  const pathToSet = edit["pathToSet"];
  if (!Array.isArray(pathToSet) || pathToSet.length === 0) {
    throw new Error("pathToSet must be a non-empty list");
  }
  let parent = catalogueDocument;
  for (const key of pathToSet.slice(0, -1) as (string | number)[]) {
    parent = (parent as Record<string | number, unknown>)[key];
  }
  (parent as Record<string | number, unknown>)[pathToSet.at(-1) as string | number] =
    edit["newValue"];
  const violationPaths = catalogueSchemaViolations(catalogueDocument).map(
    (violation) => violation.instancePath,
  );
  expect(violationPaths).toContain(textField(edit, "expectedViolationPath"));
});

test("reading an invalid catalogue throws and names the place", () => {
  const catalogueDocument = { ...exampleCatalogueDocument(), formatVersion: 2 };
  expect(() => readCatalogue(catalogueDocument)).toThrow("/formatVersion");
});

test.each(fixtureCaseEntries(casesFile, "dateCases"))("daily puzzle: $caseName", (dateCase) => {
  const catalogue = readCatalogue(exampleCatalogueDocument());
  expect(dailyReactionVersionRefForDate(catalogue, textField(dateCase, "localDate"))).toBe(
    nullableTextField(dateCase, "expectedReactionVersionRef"),
  );
});

test.each(fixtureCaseEntries(casesFile, "filePathCases"))("file path: $caseName", (pathCase) => {
  const catalogue = readCatalogue(exampleCatalogueDocument());
  expect(reactionFilePath(catalogue, textField(pathCase, "reactionVersionRef"))).toBe(
    nullableTextField(pathCase, "expectedFilePath"),
  );
});

test("a calendar key from the prototype chain is not a date in the calendar", () => {
  const catalogue = readCatalogue(exampleCatalogueDocument());
  expect(dailyReactionVersionRefForDate(catalogue, "constructor")).toBeNull();
  expect(reactionFilePath(catalogue, "toString@1")).toBeNull();
});

test("the local date uses the learner's own calendar day, zero-padded", () => {
  // new Date(year, monthIndex, day, hour) is in the local time zone, whatever it is.
  expect(localDateText(new Date(2026, 0, 5, 0, 30))).toBe("2026-01-05");
  expect(localDateText(new Date(2026, 11, 31, 23, 59))).toBe("2026-12-31");
});

test("the catalogue's tracks are read as written", () => {
  const catalogue = readCatalogue(exampleCatalogueDocument());
  const tracks = catalogueTracks(catalogue);
  expect(tracks.map((track) => track.trackSlug)).toEqual(["first-mechanisms"]);
  expect(tracks[0]?.problemSets[0]?.setItems.map((setItem) => setItem.reactionSlug)).toEqual([
    "sn2-hydroxide-bromomethane",
    "aldol-addition-base",
  ]);
});

test("a track's level, curriculum code and showcase are read as written", () => {
  const [track] = catalogueTracks(readCatalogue(exampleCatalogueDocument()));
  expect([track?.level, track?.curriculumCode, track?.showcaseReactionSlug]).toEqual([
    "foundations",
    "F1",
    "sn2-hydroxide-bromomethane",
  ]);
});

test("a track from a catalogue built before item 11 reads without them", () => {
  const document = exampleCatalogueDocument();
  const [firstTrack] = document["tracks"] as Record<string, unknown>[];
  const { level, curriculumCode, showcaseReactionSlug, ...olderTrack } = firstTrack ?? {};
  expect([level, curriculumCode, showcaseReactionSlug]).not.toContain(undefined);
  const [track] = catalogueTracks(readCatalogue({ ...document, tracks: [olderTrack] }));
  expect(track?.level).toBeUndefined();
});

test("a catalogue built before tracks existed has none", () => {
  const { tracks, ...catalogueWithoutTracks } = exampleCatalogueDocument();
  expect(tracks).toBeDefined();
  expect(catalogueTracks(readCatalogue(catalogueWithoutTracks))).toEqual([]);
});

test("a concept figure is served under t/<track slug>/", () => {
  expect(conceptFigureFilePath("aromatic-chemistry", "figures/arenium-ion.svg")).toBe(
    "t/aromatic-chemistry/figures/arenium-ion.svg",
  );
});

// Master (docs/schema-design.md §6.3)
const MASTER_FIELDS = {
  masterChallenges: [
    {
      challengeSlug: "example-route",
      title: "An example route",
      goal: "Two steps.",
      steps: [
        { reactionSlug: "sn2-hydroxide-bromomethane", notDrawnBefore: ["MeOH, HBr"] },
        {
          reactionSlug: "aldol-addition-base",
          productState: { mappedSmiles: "[CH3:1][OH:2]", mapNumberToCoordinates: { "1": [0, 0] } },
        },
      ],
      debrief: "What the authors did.",
      debriefFigurePaths: ["figures/route.svg"],
    },
  ],
  weekStartToMasterChallengeSlug: { "2026-12-06": "example-route", "2026-12-13": null },
  unshownMasterChallengeSlugs: ["example-cascade"],
};

test("a catalogue with Master challenges, frozen weeks and the unshown order is valid", () => {
  expect(catalogueSchemaViolations({ ...exampleCatalogueDocument(), ...MASTER_FIELDS })).toEqual(
    [],
  );
});

test("a frozen week's key is a date and its challenge a slug", () => {
  const badWeek = { ...MASTER_FIELDS, weekStartToMasterChallengeSlug: { "6 Dec": "a" } };
  expect(catalogueSchemaViolations({ ...exampleCatalogueDocument(), ...badWeek })).not.toEqual([]);
  const badSlug = { ...MASTER_FIELDS, weekStartToMasterChallengeSlug: { "2026-12-06": "A B" } };
  expect(catalogueSchemaViolations({ ...exampleCatalogueDocument(), ...badSlug })).not.toEqual([]);
});

test("a Master challenge is found by slug; none in a catalogue without Master", () => {
  const catalogue = readCatalogue({ ...exampleCatalogueDocument(), ...MASTER_FIELDS });
  expect(catalogueMasterChallenge(catalogue, "example-route")?.steps).toHaveLength(2);
  expect(catalogueMasterChallenge(catalogue, "example-cascade")).toBeNull();
  expect(catalogueMasterChallenge(readCatalogue(exampleCatalogueDocument()), "x")).toBeNull();
});

test("a debrief figure is served under m/<challenge slug>/", () => {
  expect(debriefFigureFilePath("example-route", "figures/route.svg")).toBe(
    "m/example-route/figures/route.svg",
  );
});
