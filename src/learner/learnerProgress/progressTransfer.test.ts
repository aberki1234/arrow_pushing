/** Tests for progressTransfer.ts. */
import { describe, expect, test } from "vitest";
import { dailyResultOf, runOf, stepOf } from "../../testSupport/progressExamples.js";
import {
  DAILY_IN_PROGRESS_STORAGE_KEY,
  type Deck,
  type LearnerProgress,
  PROGRESS_STORAGE_KEY,
  type ProgressStorage,
  emptyProgress,
  withMasterOpened,
  withStartHereShown,
  withAttemptedWeeks,
  withDailyResult,
  withRun,
  withTheme,
} from "./learnerProgress.js";
import {
  exportFileName,
  exportText,
  importProgress,
  importSummaryText,
  resetProgress,
} from "./progressTransfer.js";

const RUN_A = runOf("sn2-hydroxide-bromomethane@1", "2026-12-01T09:00:00Z", [stepOf("firstTry")]);
const RUN_B = runOf("aldol-addition-base@1", "2026-12-02T09:00:00Z", [stepOf("missed")]);

function inBrowser(): LearnerProgress {
  return withTheme(
    withDailyResult(withRun(emptyProgress(), RUN_A), "2026-12-01", dailyResultOf("🟩")),
    "dark",
  );
}

function exported(): LearnerProgress {
  let progress = withRun(withRun(emptyProgress(), RUN_A), RUN_B);
  progress = withDailyResult(progress, "2026-12-01", dailyResultOf("🟥"));
  return withDailyResult(progress, "2026-12-02", dailyResultOf("🟥🟩"));
}

test("the export file's name and text", () => {
  expect(exportFileName("2026-12-01")).toBe("arrowpush-progress-2026-12-01.json");
  expect(JSON.parse(exportText(inBrowser()))).toEqual(inBrowser());
});

describe("import", () => {
  test("merges: new runs and dates added, the browser's own daily result and settings kept", () => {
    const outcome = importProgress(inBrowser(), exportText(exported()));
    if (outcome.importOutcome !== "merged") {
      throw new Error(outcome.refusalMessage);
    }
    expect(outcome.addedRunCount).toBe(1);
    expect(outcome.addedDailyResultCount).toBe(1);
    const merged = outcome.mergedProgress;
    expect(merged.runs).toHaveLength(2);
    expect(merged.dateToDailyResult["2026-12-01"]?.shareGrid).toBe("🟩");
    expect(merged.dateToDailyResult["2026-12-02"]?.shareGrid).toBe("🟥🟩");
    expect(merged.settings.theme).toBe("dark");
  });

  test.each([
    ["not JSON", "{oops"],
    ["not progress", JSON.stringify({ runs: [] })],
  ])("refuses %s and changes nothing", (unusedName, fileText) => {
    const outcome = importProgress(inBrowser(), fileText);
    expect(outcome.importOutcome).toBe("refused");
  });

  test("the summary line", () => {
    expect(importSummaryText(4, 2)).toBe("Added 4 runs and 2 daily results.");
    expect(importSummaryText(1, 0)).toBe("Added 1 run and 0 daily results.");
    expect(importSummaryText(0, 1)).toBe("Added 0 runs and 1 daily result.");
  });
});

test("reset forgets progress and the unfinished daily puzzle", () => {
  const keyToText = new Map<string, string>([
    [PROGRESS_STORAGE_KEY, "{}"],
    [DAILY_IN_PROGRESS_STORAGE_KEY, "{}"],
    ["other.key", "kept"],
  ]);
  const storage: ProgressStorage = {
    getItem: (key): string | null => keyToText.get(key) ?? null,
    setItem: (key, value): void => {
      keyToText.set(key, value);
    },
    removeItem: (key): void => {
      keyToText.delete(key);
    },
  };
  resetProgress(storage);
  expect([...keyToText.keys()]).toEqual(["other.key"]);
});

test("import merges the attempted weeks as the same learner (docs/SPEC.md §5)", () => {
  const thisDevice = withAttemptedWeeks(inBrowser(), {
    firstAttemptedUtcWeek: "2026-W50",
    lastAttemptedUtcWeek: "2026-W50",
  });
  const oldDevice = withAttemptedWeeks(emptyProgress(), {
    firstAttemptedUtcWeek: "2026-W48",
    lastAttemptedUtcWeek: "2026-W49",
    lastPingedUtcWeek: "2026-W49",
  });
  const outcome = importProgress(thisDevice, exportText(oldDevice));
  expect(outcome.importOutcome).toBe("merged");
  if (outcome.importOutcome === "merged") {
    expect(outcome.mergedProgress).toMatchObject({
      firstAttemptedUtcWeek: "2026-W48",
      lastAttemptedUtcWeek: "2026-W50",
      lastPingedUtcWeek: "2026-W49",
    });
  }
});

describe("import: decks (SPEC §5, Decks)", () => {
  const deckOf = (deckId: string, name: string, updatedAt: string): Deck => ({
    deckId,
    name,
    reactionSlugs: ["aldol-addition-base"],
    createdAt: "2026-11-30T09:00:00.000Z",
    updatedAt,
  });

  test("decks merge by id, the later updatedAt winning; new ones are added", () => {
    const current: LearnerProgress = {
      ...emptyProgress(),
      decks: [
        deckOf("deck01", "Mine, newer", "2026-11-30T12:00:00.000Z"),
        deckOf("deck02", "Kept", "2026-11-30T10:00:00.000Z"),
      ],
    };
    const imported: LearnerProgress = {
      ...emptyProgress(),
      decks: [
        deckOf("deck01", "Theirs, older", "2026-11-30T11:00:00.000Z"),
        deckOf("deck02", "Theirs, newer", "2026-11-30T11:00:00.000Z"),
        deckOf("deck03", "New", "2026-11-30T11:00:00.000Z"),
      ],
    };
    const outcome = importProgress(current, exportText(imported));
    if (outcome.importOutcome !== "merged") {
      throw new Error(outcome.refusalMessage);
    }
    expect(outcome.mergedProgress.decks?.map((deck) => deck.name)).toEqual([
      "Mine, newer",
      "Theirs, newer",
      "New",
    ]);
  });

  test("progress without decks imports as before", () => {
    const outcome = importProgress(inBrowser(), exportText(exported()));
    expect(outcome.importOutcome === "merged" && outcome.mergedProgress.decks).toBeUndefined();
  });

  test("a deck breaking the schema refuses the file", () => {
    const broken = { ...emptyProgress(), decks: [{ deckId: "X", name: "", reactionSlugs: [] }] };
    expect(importProgress(inBrowser(), JSON.stringify(broken)).importOutcome).toBe("refused");
  });
});

describe("Start here's flag", () => {
  test.each([
    [false, false, undefined],
    [true, false, true],
    [false, true, true],
    [true, true, true],
  ])("in the browser %s, in the file %s: merged %s", (inBrowserShown, inFileShown, merged) => {
    const withFlag = (shown: boolean): LearnerProgress =>
      shown ? withStartHereShown(emptyProgress()) : emptyProgress();
    const outcome = importProgress(withFlag(inBrowserShown), exportText(withFlag(inFileShown)));
    expect(outcome.importOutcome === "merged" && outcome.mergedProgress.startHereShown).toBe(
      merged,
    );
  });
});

test.each([
  [false, false, undefined],
  [true, false, true],
  [false, true, true],
])("Master opened in the browser %s, in the file %s: merged %s", (inBrowser, inFile, merged) => {
  const withFlag = (opened: boolean): LearnerProgress =>
    opened ? withMasterOpened(emptyProgress()) : emptyProgress();
  const outcome = importProgress(withFlag(inBrowser), exportText(withFlag(inFile)));
  expect(outcome.importOutcome === "merged" && outcome.mergedProgress.masterOpened).toBe(merged);
});
