/**
 * Tests for learnerRun.ts: one run of one reaction in a run mode, from loading to being recorded
 * in learner progress, with storage, the reaction loader and the clock passed in.
 */
import { describe, expect, test } from "vitest";
import { type Catalogue, readCatalogue } from "../../../core/catalogue/catalogueReading.js";
import {
  type ProgressStorage,
  readDailyInProgress,
  readProgress,
  withSendAnonymousUsageCounts,
  writeDailyInProgress,
  writeProgress,
} from "../../learnerProgress/learnerProgress.js";
import type { WeeklyReturnPing } from "../../../core/weeklyReturn/weeklyReturnPing.js";
import { sessionSnapshot } from "../../stepSession/sessionSnapshot.js";
import type { TappedPlace } from "../../stepSession/arrowPicking.js";
import {
  type StepSession,
  checkArrows,
  continueToNextState,
  startStepSession,
  tapPlace,
} from "../../stepSession/stepSession.js";
import { exampleSessionReaction } from "../../../testSupport/exampleSessions.js";
import { isRecord, readFixtureJson } from "../../../testSupport/fixtureFiles.js";
import {
  type LearnerRun,
  type RunDependencies,
  type RunSetting,
  loadRun,
  runAfterStep,
  startRun,
} from "./learnerRun.js";

const SN2_REF = "sn2-hydroxide-bromomethane@1";

function memoryStorage(): ProgressStorage {
  const keyToText = new Map<string, string>();
  return {
    getItem: (key) => keyToText.get(key) ?? null,
    setItem: (key, value): void => {
      keyToText.set(key, value);
    },
    removeItem: (key): void => {
      keyToText.delete(key);
    },
  };
}

const atom = (mapNumber: number): TappedPlace => ({ placeKind: "atom", mapNumber });
const lonePair = (mapNumber: number): TappedPlace => ({ placeKind: "lonePair", mapNumber });
const bond = (first: number, second: number): TappedPlace => ({
  placeKind: "bond",
  mapNumbers: [first, second],
});

/** The SN2 step checked correct on the first try: lp O1 -> σ O1-C2, σ C2-Br3 -> lp Br3. */
function checkedSn2(session: StepSession): StepSession {
  return checkArrows([lonePair(1), atom(2), bond(2, 3), atom(3)].reduce(tapPlace, session));
}

function sessionOf(run: LearnerRun): StepSession {
  if (run.runPhase !== "playing") throw new Error(`the run is ${run.runPhase}, not playing`);
  return run.session;
}

/**
 * The example catalogue plus a second substitution reaction (a copy of the SN2 entry under
 * another slug), so the SN2 reaction has a related reaction.
 */
function catalogueWithRelatedReaction(): Catalogue {
  const cases = readFixtureJson("catalogue/catalogue_reading_cases.json");
  const catalogue = isRecord(cases) && isRecord(cases["catalogue"]) ? cases["catalogue"] : {};
  const reactions: unknown[] = Array.isArray(catalogue["reactions"])
    ? (catalogue["reactions"] as unknown[])
    : [];
  const sn2 = reactions.find(
    (entry) => isRecord(entry) && entry["reactionSlug"] === "sn2-hydroxide-bromomethane",
  );
  const related = isRecord(sn2)
    ? { ...sn2, reactionSlug: "sn2-cyanide-iodoethane", title: "SN2 of iodoethane" }
    : {};
  return readCatalogue({ ...catalogue, reactions: [...reactions, related] });
}

/** Dependencies with in-memory storage, the example reactions and a clock read from `times`. */
function dependencies(times: string[] = ["2026-12-01T09:00:00.000Z"]): RunDependencies {
  let clockReads = 0;
  return {
    catalogue: catalogueWithRelatedReaction(),
    storage: memoryStorage(),
    loadReaction: (reactionVersionRef) =>
      Promise.resolve(exampleSessionReaction(reactionVersionRef.split("@")[0] ?? "")),
    now: () => new Date(times[Math.min(clockReads++, times.length - 1)] ?? ""),
    pingWeeklyReturn: null,
  };
}

/** The SN2 run loaded for `setting` and played to completion on the first try. */
async function finishedSn2(setting: RunSetting, deps: RunDependencies): Promise<LearnerRun> {
  const run = await loadRun(setting, deps);
  return runAfterStep(run, continueToNextState(checkedSn2(sessionOf(run))), deps);
}

describe("a practice run", () => {
  test("loads its reaction and starts playing at the clock's time", async () => {
    const run = await loadRun(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: false },
      dependencies(),
    );
    expect(run.runPhase).toBe("playing");
    if (run.runPhase !== "playing") return;
    expect(run.session.reaction.reactionSlug).toBe("sn2-hydroxide-bromomethane");
    expect(run.session.mode).toBe("practice");
    expect(run.session.phase).toBe("drawing");
    expect(run.startedAt).toBe("2026-12-01T09:00:00.000Z");
  });

  test("whose reaction cannot be loaded says why", async () => {
    const run = await loadRun(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: false },
      { ...dependencies(), loadReaction: () => Promise.reject(new Error("the site answered 404")) },
    );
    expect(run).toMatchObject({
      runPhase: "loadFailed",
      loadError: "Error: the site answered 404",
    });
  });

  test("keeps playing after a step that does not complete it, and records nothing", async () => {
    const deps = dependencies();
    const run = await loadRun(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: false },
      deps,
    );
    const checked = checkedSn2(sessionOf(run));
    const after = runAfterStep(run, checked, deps);
    expect(after.runPhase).toBe("playing");
    expect(sessionOf(after)).toBe(checked);
    expect(readProgress(deps.storage).runs).toEqual([]);
  });
});

describe("a finished practice run", () => {
  test("is recorded in progress once, when it completes, and shows the finished view", async () => {
    const deps = dependencies();
    const run = await loadRun(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: false },
      deps,
    );
    const completed = continueToNextState(checkedSn2(sessionOf(run)));
    const finished = runAfterStep(run, completed, deps);
    expect(finished).toMatchObject({
      runPhase: "finished",
      stepResults: completed.stepResults,
      extras: { masteryBefore: null, masteryAfter: 100 },
    });
    const recorded = {
      reactionVersionRef: SN2_REF,
      mode: "practice",
      startedAt: "2026-12-01T09:00:00.000Z",
      stepResults: completed.stepResults,
    };
    expect(readProgress(deps.storage).runs).toEqual([recorded]);
    expect(runAfterStep(finished, completed, deps)).toBe(finished);
    expect(readProgress(deps.storage).runs).toEqual([recorded]);
  });

  test("offers related reactions when finished, unless played from a problem set", async () => {
    const outside = await finishedSn2(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: false },
      dependencies(),
    );
    const inSet = await finishedSn2(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: true },
      dependencies(),
    );
    if (outside.runPhase !== "finished" || inSet.runPhase !== "finished") {
      throw new Error("both runs should be finished");
    }
    expect(outside.extras.relatedCards.length).toBeGreaterThan(0);
    expect(inSet.extras.relatedCards).toEqual([]);
  });
});

describe("Play again", () => {
  test("starts a finished practice run again at the clock's new time", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z", "2026-12-01T09:05:00.000Z"]);
    const finished = await finishedSn2(
      { runMode: "practice", reactionVersionRef: SN2_REF, inProblemSet: false },
      deps,
    );
    const again = startRun(finished, deps);
    expect(again.runPhase).toBe("playing");
    expect(sessionOf(again).phase).toBe("drawing");
    expect(sessionOf(again).stepResults).toEqual([]);
    expect(again).toMatchObject({ startedAt: "2026-12-01T09:05:00.000Z" });
  });
});

describe("a checkpoint or Master run (SPEC §1 Master)", () => {
  test.each([
    { runMode: "checkpoint", reactionVersionRef: SN2_REF, problemSetRef: "first-mechanisms/cp" },
    { runMode: "master", reactionVersionRef: SN2_REF, masterStepRef: "2026-11-29/1" },
  ] as const)("is played by its rules and recorded with its ref: $runMode", async (setting) => {
    const deps = dependencies();
    const run = await loadRun(setting, deps);
    expect(sessionOf(run).mode).toBe(setting.runMode);
    const finished = await finishedSn2(setting, deps);
    const refs =
      "problemSetRef" in setting
        ? { problemSetRef: setting.problemSetRef }
        : { masterStepRef: setting.masterStepRef };
    expect(readProgress(deps.storage).runs.at(-1)).toMatchObject({
      mode: setting.runMode,
      ...refs,
    });
    expect(finished).toMatchObject({ runPhase: "finished", extras: { relatedCards: [] } });
  });
});

describe("a Review run (SPEC §1 Review)", () => {
  test("is played by the practice rules and records the mistake family it retested", async () => {
    const deps = dependencies();
    const setting: RunSetting = {
      runMode: "spacedReview",
      reactionVersionRef: SN2_REF,
      retestedMistakeFamily: "a-leaving-group-must-be-able-to-leave",
    };
    expect(sessionOf(await loadRun(setting, deps)).mode).toBe("spacedReview");
    const finished = await finishedSn2(setting, deps);
    expect(readProgress(deps.storage).runs.at(-1)).toMatchObject({
      mode: "spacedReview",
      retestedMistakeFamily: "a-leaving-group-must-be-able-to-leave",
    });
    expect(finished).toMatchObject({ runPhase: "finished", extras: { relatedCards: [] } });
  });

  test("a reaction redo records no mistake family", async () => {
    const deps = dependencies();
    const setting: RunSetting = {
      runMode: "spacedReview",
      reactionVersionRef: SN2_REF,
      retestedMistakeFamily: null,
    };
    await finishedSn2(setting, deps);
    const recorded = readProgress(deps.storage).runs.at(-1);
    expect(recorded?.mode).toBe("spacedReview");
    expect(recorded !== undefined && "retestedMistakeFamily" in recorded).toBe(false);
  });
});

const PUZZLE = { localDate: "2026-12-01", puzzleNumber: 7, reactionVersionRef: SN2_REF };
const DAILY: RunSetting = { runMode: "daily", puzzle: PUZZLE };

/** Saves an unfinished daily puzzle started on `localDate`. */
function saveUnfinished(storage: ProgressStorage, localDate: string, session: StepSession): void {
  writeDailyInProgress(storage, {
    formatVersion: 1,
    localDate,
    puzzleNumber: PUZZLE.puzzleNumber,
    reactionVersionRef: SN2_REF,
    startedAt: `${localDate}T08:00:00.000Z`,
    snapshot: sessionSnapshot(session),
  });
}

describe("a daily run", () => {
  test("waits to be started, and drops a puzzle left unfinished on an earlier day", async () => {
    const deps = dependencies();
    const sn2 = exampleSessionReaction("sn2-hydroxide-bromomethane");
    saveUnfinished(deps.storage, "2026-11-30", startStepSession(sn2, "daily"));
    const run = await loadRun(DAILY, deps);
    expect(run.runPhase).toBe("notStarted");
    expect(readDailyInProgress(deps.storage)).toBeNull();
  });
});

describe("a daily run being played", () => {
  test("once started, is played by the daily rules and saved as unfinished", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z"]);
    const started = startRun(await loadRun(DAILY, deps), deps);
    expect(started.runPhase).toBe("playing");
    expect(sessionOf(started).mode).toBe("daily");
    expect(readDailyInProgress(deps.storage)).toMatchObject({
      localDate: "2026-12-01",
      puzzleNumber: 7,
      reactionVersionRef: SN2_REF,
      startedAt: "2026-12-01T09:00:00.000Z",
    });
  });

  test("is saved after every check and resumed where it was left, at its start time", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z"]);
    const started = startRun(await loadRun(DAILY, deps), deps);
    const wrong = checkArrows([lonePair(1), atom(3)].reduce(tapPlace, sessionOf(started)));
    runAfterStep(started, wrong, deps);
    expect(readDailyInProgress(deps.storage)?.snapshot).toEqual(sessionSnapshot(wrong));
    const resumed = await loadRun(DAILY, deps);
    expect(resumed).toMatchObject({ runPhase: "playing", startedAt: "2026-12-01T09:00:00.000Z" });
    expect(sessionOf(resumed)).toMatchObject({ phase: "drawing", wrongCheckCount: 1 });
  });
});

describe("a finished daily run", () => {
  test("saved after its last step was checked, is finished and recorded on return", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z"]);
    const started = startRun(await loadRun(DAILY, deps), deps);
    runAfterStep(started, checkedSn2(sessionOf(started)), deps);
    const returned = await loadRun(DAILY, deps);
    expect(returned.runPhase).toBe("finished");
    expect(readProgress(deps.storage).runs).toHaveLength(1);
    expect(readDailyInProgress(deps.storage)).toBeNull();
  });

  test("records its daily result for the puzzle's date when it completes", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z"]);
    const started = startRun(await loadRun(DAILY, deps), deps);
    const finished = runAfterStep(
      started,
      continueToNextState(checkedSn2(sessionOf(started))),
      deps,
    );
    const dailyResult = {
      reactionVersionRef: SN2_REF,
      puzzleNumber: 7,
      runStartedAt: "2026-12-01T09:00:00.000Z",
      shareGrid: "🟩",
      score: 3,
    };
    expect(finished).toMatchObject({ runPhase: "finished", dailyResult });
    expect(readProgress(deps.storage).dateToDailyResult).toEqual({ "2026-12-01": dailyResult });
  });
});

describe("a daily run finished earlier", () => {
  test("opens on that run's finished view the same day", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z"]);
    const started = startRun(await loadRun(DAILY, deps), deps);
    const completed = continueToNextState(checkedSn2(sessionOf(started)));
    runAfterStep(started, completed, deps);
    const reopened = await loadRun(DAILY, deps);
    expect(reopened).toMatchObject({
      runPhase: "finished",
      startedAt: "2026-12-01T09:00:00.000Z",
      stepResults: completed.stepResults,
      dailyResult: { puzzleNumber: 7, shareGrid: "🟩" },
      extras: { masteryBefore: 100, masteryAfter: 100 },
    });
    expect(readProgress(deps.storage).runs).toHaveLength(1);
  });

  test("once finished, cannot be started again", async () => {
    const deps = dependencies(["2026-12-01T09:00:00.000Z"]);
    const started = startRun(await loadRun(DAILY, deps), deps);
    const finished = runAfterStep(
      started,
      continueToNextState(checkedSn2(sessionOf(started))),
      deps,
    );
    expect(startRun(finished, deps)).toBe(finished);
    expect(readDailyInProgress(deps.storage)).toBeNull();
  });
});

// ---- The weekly return ping (docs/SPEC.md §5) ----

const PRACTICE_SN2: RunSetting = {
  runMode: "practice",
  reactionVersionRef: SN2_REF,
  inProblemSet: false,
};

/** Dependencies whose pinger records each ping and answers `delivered`. */
function pingingDependencies(delivered: boolean): {
  deps: RunDependencies;
  sentPings: WeeklyReturnPing[];
} {
  const sentPings: WeeklyReturnPing[] = [];
  return {
    sentPings,
    deps: {
      ...dependencies(["2026-12-01T09:00:00.000Z"]),
      pingWeeklyReturn: (ping): Promise<boolean> => {
        sentPings.push(ping);
        return Promise.resolve(delivered);
      },
    },
  };
}

/** The run after one wrong check (an arrow from the O1 lone pair to Br3 is not the SN2 step). */
function afterWrongCheck(run: LearnerRun, deps: RunDependencies): LearnerRun {
  const drawn = runAfterStep(run, [lonePair(1), atom(3)].reduce(tapPlace, sessionOf(run)), deps);
  return runAfterStep(drawn, checkArrows(sessionOf(drawn)), deps);
}

/** Let the pinger's promise and what follows it run. */
async function settled(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

describe("the weekly return ping (docs/SPEC.md §5)", () => {
  test("a check records its UTC week in progress, though the run is unfinished", async () => {
    const { deps } = pingingDependencies(true);
    afterWrongCheck(await loadRun(PRACTICE_SN2, deps), deps);
    expect(readProgress(deps.storage)).toMatchObject({
      firstAttemptedUtcWeek: "2026-W49",
      lastAttemptedUtcWeek: "2026-W49",
    });
    expect(readProgress(deps.storage).runs).toEqual([]);
  });

  test("the first check of the week sends one ping, recorded once delivered", async () => {
    const { deps, sentPings } = pingingDependencies(true);
    const run = afterWrongCheck(await loadRun(PRACTICE_SN2, deps), deps);
    await settled();
    expect(sentPings).toEqual([
      {
        isoWeek: "2026-W49",
        playedInPreviousWeek: false,
        firstPlayedWeek: "2026-W49",
        arrivedThroughSharedLink: false,
      },
    ]);
    expect(readProgress(deps.storage).lastPingedUtcWeek).toBe("2026-W49");
    runAfterStep(run, checkArrows(sessionOf(run)), deps);
    await settled();
    expect(sentPings).toHaveLength(1);
  });

  test("a ping not delivered is not recorded, and the next check tries again", async () => {
    const { deps, sentPings } = pingingDependencies(false);
    const run = afterWrongCheck(await loadRun(PRACTICE_SN2, deps), deps);
    await settled();
    expect(readProgress(deps.storage).lastPingedUtcWeek).toBeUndefined();
    runAfterStep(run, checkArrows(sessionOf(run)), deps);
    await settled();
    expect(sentPings).toHaveLength(2);
  });
});

describe("the weekly return ping when nothing may be sent (docs/SPEC.md §5)", () => {
  test("with the toggle off the week is still recorded, but nothing is sent", async () => {
    const { deps, sentPings } = pingingDependencies(true);
    writeProgress(deps.storage, withSendAnonymousUsageCounts(readProgress(deps.storage), false));
    afterWrongCheck(await loadRun(PRACTICE_SN2, deps), deps);
    await settled();
    expect(sentPings).toEqual([]);
    expect(readProgress(deps.storage).lastAttemptedUtcWeek).toBe("2026-W49");
  });

  test("without a server to send to the week is still recorded", async () => {
    const deps = dependencies();
    afterWrongCheck(await loadRun(PRACTICE_SN2, deps), deps);
    expect(readProgress(deps.storage).lastAttemptedUtcWeek).toBe("2026-W49");
  });

  test("drawing without checking records nothing", async () => {
    const { deps, sentPings } = pingingDependencies(true);
    const run = await loadRun(PRACTICE_SN2, deps);
    runAfterStep(run, [lonePair(1), atom(3)].reduce(tapPlace, sessionOf(run)), deps);
    await settled();
    expect(readProgress(deps.storage).lastAttemptedUtcWeek).toBeUndefined();
    expect(sentPings).toEqual([]);
  });
});

describe("keeping progress (SPEC §5, item 19)", () => {
  const practice = {
    runMode: "practice",
    reactionVersionRef: SN2_REF,
    inProblemSet: false,
  } as const;

  test("the first finished run is marked, and asks once to keep the storage", async () => {
    let asks = 0;
    const deps = {
      ...dependencies(),
      askToKeepStorage: (): void => {
        asks += 1;
      },
    };
    const first = await finishedSn2(practice, deps);
    expect(first.runPhase === "finished" && first.extras.isFirstFinishedRun).toBe(true);
    expect(asks).toBe(1);
    const second = await finishedSn2(practice, deps);
    expect(second.runPhase === "finished" && second.extras.isFirstFinishedRun).toBe(false);
    expect(asks).toBe(1);
  });

  test("without a way to ask, the run finishes as before", async () => {
    const finished = await finishedSn2(practice, dependencies());
    expect(finished.runPhase).toBe("finished");
  });
});
