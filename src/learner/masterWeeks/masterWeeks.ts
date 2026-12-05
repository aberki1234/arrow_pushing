/**
 * Master's weeks for one learner (docs/SPEC.md §1 "Master"; docs/schema-design.md §6.3).
 *
 * Rules
 *   * A step is done by its first finished master run (mode "master", masterStepRef
 *     "<weekStart>/<stepNumber>"); that run is its score. Steps open one after another. A done
 *     step can be played again; the Archive shows each step's best run.
 *   * A week is finished when every step is done; it counts for the streak when every step's run
 *     started before the next Sunday 00:00 UTC. Finishing an old week later (from the Archive)
 *     marks it finished but does not count.
 *   * The weekly streak: consecutive weeks counted, ending this week or, while this week is not
 *     finished, last week. A week with no challenge neither counts nor breaks it.
 */
import type { CatalogueMasterChallenge } from "../../core/catalogue/catalogueReading.js";
import {
  type MasterCalendar,
  type MasterCalendarWeek,
  addWeeks,
  masterCalendarWeeks,
  masterWeekStartOf,
} from "../../core/catalogue/masterCalendar.js";
import { dateBefore } from "../dailyPuzzle/dailyPuzzle.js";
import { maximumPoints, totalPoints } from "../stepSession/stepScoring.js";
import type { RunRecord } from "../learnerProgress/learnerProgress.js";

/** How many weeks the streak strip shows, ending this week. */
export const MASTER_STRIP_WEEK_COUNT = 12;

export type MasterStepStatus = "done" | "open" | "locked";

export interface MasterStepProgress {
  readonly stepNumber: number;
  readonly status: MasterStepStatus;
  /** The step's first finished run, or null. */
  readonly run: RunRecord | null;
}

export interface MasterWeekProgress {
  readonly steps: readonly MasterStepProgress[];
  /** The open step's number, or null once the week is finished. */
  readonly nextStepNumber: number | null;
  readonly finished: boolean;
  /** Finished with every step's run started within the week. */
  readonly finishedInWeek: boolean;
  /** Points of the done steps' first runs and their maximum. */
  readonly points: number;
  readonly maximumPoints: number;
  /** Points of the done steps' best runs and their maximum (the Archive's score). */
  readonly bestPoints: number;
  readonly bestMaximumPoints: number;
}

export type MasterWeekStatus = "finishedInWeek" | "finishedLater" | "notFinished" | "noChallenge";

export interface MasterStripWeek {
  readonly weekStart: string;
  readonly weekNumber: number;
  readonly isCurrent: boolean;
  readonly status: MasterWeekStatus;
  /** The week's challenge title, or null when it has none. */
  readonly challengeTitle: string | null;
}

/** "2026-12-06", 2 -> "2026-12-06/2". */
export function masterStepRefOf(weekStart: string, stepNumber: number): string {
  return `${weekStart}/${String(stepNumber)}`;
}

function isRunOfStep(run: RunRecord, masterStepRef: string): boolean {
  return run.mode === "master" && run.masterStepRef === masterStepRef;
}

/** Whether `run` beats `other`: more points, or as many and earlier. */
function scoresHigher(run: RunRecord, other: RunRecord): boolean {
  const points = totalPoints(run.stepResults);
  const otherPoints = totalPoints(other.stepResults);
  return (
    points > otherPoints ||
    (points === otherPoints && Date.parse(run.startedAt) < Date.parse(other.startedAt))
  );
}

/** The step's run with the most points (the earliest of equals), or null. */
function bestRunOfStep(runs: readonly RunRecord[], masterStepRef: string): RunRecord | null {
  return runs
    .filter((run) => isRunOfStep(run, masterStepRef))
    .reduce<RunRecord | null>(
      (best, run) => (best === null || scoresHigher(run, best) ? run : best),
      null,
    );
}

/** The earliest run of each step ref, by start time. */
function firstRunOfStep(runs: readonly RunRecord[], masterStepRef: string): RunRecord | null {
  let first: RunRecord | null = null;
  for (const run of runs) {
    if (
      isRunOfStep(run, masterStepRef) &&
      (first === null || Date.parse(run.startedAt) < Date.parse(first.startedAt))
    ) {
      first = run;
    }
  }
  return first;
}

export function masterWeekProgress(
  challenge: CatalogueMasterChallenge,
  weekStart: string,
  runs: readonly RunRecord[],
): MasterWeekProgress {
  const stepRuns = [...challenge.steps.keys()].map((position) =>
    firstRunOfStep(runs, masterStepRefOf(weekStart, position + 1)),
  );
  const firstNotDone = stepRuns.findIndex((run) => run === null);
  const steps = stepRuns.map((run, position) => ({
    stepNumber: position + 1,
    status: statusOf(run, position === firstNotDone),
    run,
  }));
  const doneRuns = stepRuns.filter((run): run is RunRecord => run !== null);
  const bestRuns = [...challenge.steps.keys()]
    .map((position) => bestRunOfStep(runs, masterStepRefOf(weekStart, position + 1)))
    .filter((run): run is RunRecord => run !== null);
  const weekEnd = Date.parse(`${addWeeks(weekStart, 1)}T00:00:00Z`);
  const finished = firstNotDone === -1;
  return {
    steps,
    nextStepNumber: finished ? null : firstNotDone + 1,
    finished,
    finishedInWeek: finished && doneRuns.every((run) => Date.parse(run.startedAt) < weekEnd),
    points: doneRuns.reduce((sum, run) => sum + totalPoints(run.stepResults), 0),
    maximumPoints: doneRuns.reduce((sum, run) => sum + maximumPoints(run.stepResults), 0),
    bestPoints: bestRuns.reduce((sum, run) => sum + totalPoints(run.stepResults), 0),
    bestMaximumPoints: bestRuns.reduce((sum, run) => sum + maximumPoints(run.stepResults), 0),
  };
}

function statusOf(run: RunRecord | null, isFirstNotDone: boolean): MasterStepStatus {
  if (run !== null) {
    return "done";
  }
  return isFirstNotDone ? "open" : "locked";
}

/** The parts of a catalogue the streak reads. */
export interface MasterCatalogue extends MasterCalendar {
  readonly masterChallenges?: readonly CatalogueMasterChallenge[];
}

function weekStatusOf(
  catalogue: MasterCatalogue,
  runs: readonly RunRecord[],
  week: MasterCalendarWeek,
): { status: MasterWeekStatus; challengeTitle: string | null } {
  const challenge = (catalogue.masterChallenges ?? []).find(
    (candidate) => candidate.challengeSlug === week.challengeSlug,
  );
  if (challenge === undefined) {
    return { status: "noChallenge", challengeTitle: null };
  }
  const progress = masterWeekProgress(challenge, week.weekStart, runs);
  const status = progress.finishedInWeek
    ? "finishedInWeek"
    : progress.finished
      ? "finishedLater"
      : "notFinished";
  return { status, challengeTitle: challenge.title };
}

/** The strip's weeks: up to MASTER_STRIP_WEEK_COUNT, ending `currentWeekStart`. */
export function masterStrip(
  catalogue: MasterCatalogue,
  runs: readonly RunRecord[],
  currentWeekStart: string,
): MasterStripWeek[] {
  return masterCalendarWeeks(catalogue, currentWeekStart)
    .slice(-MASTER_STRIP_WEEK_COUNT)
    .map((week) => ({
      weekStart: week.weekStart,
      weekNumber: week.weekNumber,
      isCurrent: week.weekStart === currentWeekStart,
      ...weekStatusOf(catalogue, runs, week),
    }));
}

export function masterStreak(
  catalogue: MasterCatalogue,
  runs: readonly RunRecord[],
  currentWeekStart: string,
): number {
  const weeksNewestFirst = masterCalendarWeeks(catalogue, currentWeekStart).reverse();
  let streak = 0;
  for (const week of weeksNewestFirst) {
    const { status } = weekStatusOf(catalogue, runs, week);
    if (status === "finishedInWeek") {
      streak += 1;
    } else if (status !== "noChallenge" && week.weekStart !== currentWeekStart) {
      break;
    }
  }
  return streak;
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function dayAndMonth(dateText: string): { day: number; month: string } {
  const date = new Date(`${dateText}T00:00:00Z`);
  return { day: date.getUTCDate(), month: MONTH_NAMES[date.getUTCMonth()] ?? "" };
}

/** "2026-12-06" -> "6–12 Dec"; across months "29 Nov – 5 Dec". */
export function masterWeekDatesText(weekStart: string): string {
  const first = dayAndMonth(weekStart);
  const saturday = dayAndMonth(dateBefore(addWeeks(weekStart, 1)));
  return first.month === saturday.month
    ? `${String(first.day)}–${String(saturday.day)} ${first.month}`
    : `${String(first.day)} ${first.month} – ${String(saturday.day)} ${saturday.month}`;
}

/** "2026-12-13" -> "Sunday 13 Dec". */
export function masterWeekOpeningText(weekStart: string): string {
  const { day, month } = dayAndMonth(weekStart);
  return `Sunday ${String(day)} ${month}`;
}

/** How long Master's tab says New, from the week of its first challenge (owner, 2026-12-05). */
export const MASTER_NEW_LABEL_WEEK_COUNT = 4;

/**
 * Whether Master's tab shows New: to a returning learner (one with a run), from the week of
 * Master's first challenge for MASTER_NEW_LABEL_WEEK_COUNT weeks, until Master is first opened.
 */
export function masterNewLabelShown(
  calendar: MasterCalendar,
  progress: { readonly runs: readonly unknown[]; readonly masterOpened?: true },
  now: Date,
): boolean {
  if (progress.runs.length === 0 || progress.masterOpened === true) {
    return false;
  }
  const currentWeekStart = masterWeekStartOf(now);
  const firstWeek = masterCalendarWeeks(calendar, currentWeekStart).find(
    (week) => week.challengeSlug !== null,
  );
  return (
    firstWeek !== undefined &&
    currentWeekStart < addWeeks(firstWeek.weekStart, MASTER_NEW_LABEL_WEEK_COUNT)
  );
}
