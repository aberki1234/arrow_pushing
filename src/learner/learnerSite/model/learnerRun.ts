/**
 * One run: one play-through of a reaction version in one run mode (docs/schema-design.md §0),
 * from loading its reaction to recording it in learner progress, once, when it is complete.
 * Storage, the reaction loader and the clock are passed in (RunDependencies), so a run touches
 * them only through those interfaces.
 */
import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
import {
  type DailyPuzzle,
  dailyPageStateOf,
  dailyResultOf,
} from "../../dailyPuzzle/dailyPuzzle.js";
import {
  type DailyResult,
  type LearnerProgress,
  type ProgressStorage,
  type RunRecord,
  attemptedWeeksOf,
  clearDailyInProgress,
  readDailyInProgress,
  readProgress,
  runOfDailyResult,
  runRecordOf,
  sendsAnonymousUsageCounts,
  withAttemptedWeeks,
  withDailyResult,
  withRun,
  writeDailyInProgress,
  writeProgress,
} from "../../learnerProgress/learnerProgress.js";
import { resumeStepSession, sessionSnapshot } from "../../stepSession/sessionSnapshot.js";
import type { SessionReaction } from "../../stepSession/sessionReaction.js";
import {
  type StepResult,
  type StepSession,
  startStepSession,
} from "../../stepSession/stepSession.js";
import { utcIsoWeekOf } from "../../../core/weeklyReturn/utcIsoWeeks.js";
import {
  pingToSend,
  withCheckInWeek,
  withPingDelivered,
} from "../../weeklyReturnPing/attemptedWeeks.js";
import { sessionMadeCheck } from "../../weeklyReturnPing/checkDetection.js";
import type { WeeklyReturnPinger } from "../../weeklyReturnPing/pingSending.js";
import { type FinishedViewExtras, finishedViewExtras } from "./runSummaryView.js";

/** Which reaction is played, in which run mode, and where from. */
export type RunSetting =
  | {
      readonly runMode: "practice";
      readonly reactionVersionRef: string;
      /** Played from a Learn problem set: the finished view offers no related reactions. */
      readonly inProblemSet: boolean;
    }
  | {
      readonly runMode: "checkpoint";
      readonly reactionVersionRef: string;
      /** The checkpoint, "<trackSlug>/<problemSetSlug>", recorded with the run. */
      readonly problemSetRef: string;
    }
  | {
      /** A Master step (SPEC §1 "Master"): the daily's rules, the name hidden. */
      readonly runMode: "master";
      readonly reactionVersionRef: string;
      /** The step, "<weekStart>/<stepNumber>", recorded with the run. */
      readonly masterStepRef: string;
    }
  | {
      readonly runMode: "daily";
      /** Today's puzzle, fixed when the run is loaded: it counts for the day it started. */
      readonly puzzle: DailyPuzzle;
    }
  | {
      /** A Review play (SPEC §1 "Review"): practice rules, no related reactions. */
      readonly runMode: "spacedReview";
      readonly reactionVersionRef: string;
      /** The mistake family a mistake-retest play is for, recorded on the run; null for a redo. */
      readonly retestedMistakeFamily: string | null;
    };

export interface RunDependencies {
  readonly catalogue: Catalogue;
  readonly storage: ProgressStorage;
  readonly loadReaction: (reactionVersionRef: string) => Promise<SessionReaction>;
  readonly now: () => Date;
  /** Sends the weekly return ping (docs/SPEC.md §5); null when the site has no server address. */
  readonly pingWeeklyReturn: WeeklyReturnPinger | null;
  /**
   * Asks the browser to keep the site's storage (navigator.storage.persist(); SPEC §5, "Keeping
   * progress"), called once, when the device's first run finishes; absent where it may not ask.
   */
  readonly askToKeepStorage?: () => void;
}

export type LearnerRun = {
  readonly setting: RunSetting;
} & (
  | { readonly runPhase: "loadFailed"; readonly loadError: string }
  | {
      /** A daily puzzle not started yet. */
      readonly runPhase: "notStarted";
      readonly reaction: SessionReaction;
      /** The learner's progress when the run was loaded (the daily streak). */
      readonly progress: LearnerProgress;
    }
  | {
      readonly runPhase: "playing";
      readonly reaction: SessionReaction;
      /** ISO time the run started; with the reaction version, it identifies the run. */
      readonly startedAt: string;
      readonly session: StepSession;
    }
  | {
      readonly runPhase: "finished";
      readonly reaction: SessionReaction;
      readonly startedAt: string;
      readonly stepResults: readonly StepResult[];
      /** A daily run's result; null in the other run modes. */
      readonly dailyResult: DailyResult | null;
      /** The learner's progress with this run recorded (the daily streak). */
      readonly progress: LearnerProgress;
      /** What the finished view adds from the learner's history. */
      readonly extras: FinishedViewExtras;
    }
);

/** The run for `setting`, with its reaction loaded. */
export async function loadRun(
  setting: RunSetting,
  dependencies: RunDependencies,
): Promise<LearnerRun> {
  let reaction: SessionReaction;
  try {
    reaction = await dependencies.loadReaction(reactionVersionRefOf(setting));
  } catch (error: unknown) {
    return { setting, runPhase: "loadFailed", loadError: String(error) };
  }
  if (setting.runMode === "daily") {
    return dailyRunOnOpening(setting, reaction, dependencies);
  }
  return playingFromStart(setting, reaction, dependencies);
}

function reactionVersionRefOf(setting: RunSetting): string {
  return setting.runMode === "daily"
    ? setting.puzzle.reactionVersionRef
    : setting.reactionVersionRef;
}

/** A daily run as the page opens: a puzzle saved on an earlier day is dropped. */
function dailyRunOnOpening(
  setting: RunSetting & { readonly runMode: "daily" },
  reaction: SessionReaction,
  dependencies: RunDependencies,
): LearnerRun {
  const progress = readProgress(dependencies.storage);
  const opened = dailyPageStateOf(
    setting.puzzle,
    progress,
    readDailyInProgress(dependencies.storage),
  );
  if (opened.pageState === "inProgress") {
    const session = resumeStepSession(reaction, opened.saved.snapshot);
    const resumed: LearnerRun = {
      setting,
      runPhase: "playing",
      reaction,
      startedAt: opened.saved.startedAt,
      session,
    };
    // Saved just after its last step was correct or missed: the run is already complete.
    return runAfterStep(resumed, session, dependencies);
  }
  if (opened.pageState === "finished") {
    const { dailyResult } = opened;
    return {
      setting,
      runPhase: "finished",
      reaction,
      startedAt: dailyResult.runStartedAt,
      stepResults: runOfDailyResult(progress, dailyResult)?.stepResults ?? [],
      dailyResult,
      progress,
      extras: finishedViewExtras(dependencies.catalogue, reaction, progress, progress),
    };
  }
  if (opened.dropSavedPuzzle) {
    clearDailyInProgress(dependencies.storage);
  }
  return { setting, runPhase: "notStarted", reaction, progress };
}

function playingFromStart(
  setting: RunSetting,
  reaction: SessionReaction,
  dependencies: RunDependencies,
): LearnerRun {
  return {
    setting,
    runPhase: "playing",
    reaction,
    startedAt: dependencies.now().toISOString(),
    session: startStepSession(reaction, setting.runMode),
  };
}

/** A daily puzzle started, or a finished practice run started again (Play again). */
export function startRun(run: LearnerRun, dependencies: RunDependencies): LearnerRun {
  const startable =
    run.runPhase === "notStarted" ||
    (run.runPhase === "finished" && run.setting.runMode === "practice");
  if (!startable) {
    return run;
  }
  const started = playingFromStart(run.setting, run.reaction, dependencies);
  saveUnfinishedDaily(started, dependencies);
  return started;
}

/** A daily run still being played is saved, to be resumed on return. */
function saveUnfinishedDaily(run: LearnerRun, dependencies: RunDependencies): void {
  if (run.setting.runMode !== "daily" || run.runPhase !== "playing") {
    return;
  }
  const { puzzle } = run.setting;
  writeDailyInProgress(dependencies.storage, {
    formatVersion: 1,
    localDate: puzzle.localDate,
    puzzleNumber: puzzle.puzzleNumber,
    reactionVersionRef: puzzle.reactionVersionRef,
    startedAt: run.startedAt,
    snapshot: sessionSnapshot(run.session),
  });
}

/** The run after its step session moved on to `next`. */
export function runAfterStep(
  run: LearnerRun,
  next: StepSession,
  dependencies: RunDependencies,
): LearnerRun {
  if (run.runPhase !== "playing") {
    return run;
  }
  if (sessionMadeCheck(run.session, next)) {
    recordCheckForWeeklyReturn(dependencies);
  }
  if (next.phase !== "complete") {
    const playing: LearnerRun = { ...run, session: next };
    saveUnfinishedDaily(playing, dependencies);
    return playing;
  }
  const record = withSettingRefs(
    runRecordOf(next, run.startedAt, problemSetRefOf(run.setting)),
    run.setting,
  );
  const dailyResult =
    run.setting.runMode === "daily" ? dailyResultOf(run.setting.puzzle, record) : null;
  const before = readProgress(dependencies.storage);
  let after = withRun(before, record);
  if (run.setting.runMode === "daily" && dailyResult !== null) {
    after = withDailyResult(after, run.setting.puzzle.localDate, dailyResult);
    clearDailyInProgress(dependencies.storage);
  }
  writeProgress(dependencies.storage, after);
  if (before.runs.length === 0) {
    dependencies.askToKeepStorage?.();
  }
  return {
    setting: run.setting,
    runPhase: "finished",
    reaction: run.reaction,
    startedAt: run.startedAt,
    stepResults: next.stepResults,
    dailyResult,
    progress: after,
    extras: extrasFor(
      run.setting,
      finishedViewExtras(dependencies.catalogue, run.reaction, before, after),
    ),
  };
}

/**
 * A check was made (docs/SPEC.md §5, "Weekly return ping"): record its UTC week in progress and,
 * on the week's first check, send the ping. The ping goes in the background: it never delays
 * play, and its week is recorded as pinged only once the server accepts it.
 */
function recordCheckForWeeklyReturn(dependencies: RunDependencies): void {
  const checkWeek = utcIsoWeekOf(dependencies.now());
  const progress = readProgress(dependencies.storage);
  const attemptedWeeks = withCheckInWeek(attemptedWeeksOf(progress), checkWeek);
  writeProgress(dependencies.storage, withAttemptedWeeks(progress, attemptedWeeks));
  const { pingWeeklyReturn } = dependencies;
  const sendingAllowed = pingWeeklyReturn !== null && sendsAnonymousUsageCounts(progress);
  const ping = pingToSend(attemptedWeeks, checkWeek, sendingAllowed);
  if (ping === null || pingWeeklyReturn === null) {
    return;
  }
  void pingWeeklyReturn(ping).then((delivered) => {
    if (!delivered) {
      return;
    }
    // Read again: the run may have saved progress while the ping was on its way.
    const latest = readProgress(dependencies.storage);
    const pinged = withPingDelivered(attemptedWeeksOf(latest), ping.isoWeek);
    writeProgress(dependencies.storage, withAttemptedWeeks(latest, pinged));
  });
}

function problemSetRefOf(setting: RunSetting): string | null {
  return setting.runMode === "checkpoint" ? setting.problemSetRef : null;
}

/**
 * A mistake-retest play's run records the family it retested (spacingSchedule.ts reads it); a
 * Master run records its step (masterWeeks.ts reads it).
 */
function withSettingRefs(record: RunRecord, setting: RunSetting): RunRecord {
  if (setting.runMode === "master") {
    return { ...record, masterStepRef: setting.masterStepRef };
  }
  return setting.runMode === "spacedReview" && setting.retestedMistakeFamily !== null
    ? { ...record, retestedMistakeFamily: setting.retestedMistakeFamily }
    : record;
}

/** Related reactions are offered only for a practice run played outside a problem set. */
function extrasFor(setting: RunSetting, extras: FinishedViewExtras): FinishedViewExtras {
  const offersRelated = setting.runMode === "practice" && !setting.inProblemSet;
  return offersRelated ? extras : { ...extras, relatedCards: [] };
}
