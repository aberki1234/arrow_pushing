/**
 * The learner's progress in the browser (docs/schema-design.md section 7; decided 2026-11-25,
 * item 7b), kept in localStorage and checked against schema/progress.schema.json when read.
 *
 * Keys
 *   arrowpush.progress             runs (both modes, saved when a run completes), daily results by
 *                                  local date, settings (theme, sending anonymous usage counts),
 *                                  the attempted weeks of the weekly return ping (docs/SPEC.md §5)
 *   arrowpush.progress.unreadable  the old text, kept when the saved progress cannot be read, so
 *                                  starting afresh destroys nothing
 *   arrowpush.dailyInProgress      the unfinished daily puzzle, saved after every check and step
 *
 * Storage is passed in (the browser's localStorage, or a map in tests). Functions that change
 * progress return a new value; nothing is written until writeProgress.
 */
import { Ajv2020 } from "ajv/dist/2020.js";
import progressSchemaJson from "../../../schema/progress.schema.json";
import type { SessionSnapshot } from "../stepSession/sessionSnapshot.js";
import type { SessionMode, StepResult, StepSession } from "../stepSession/stepSession.js";
import { reactionVersionRef } from "../../core/catalogue/reactionVersionRefs.js";
import {
  type AttemptedWeeks,
  attemptedWeeksFromHistory,
} from "../weeklyReturnPing/attemptedWeeks.js";

export const PROGRESS_STORAGE_KEY = "arrowpush.progress";
export const UNREADABLE_PROGRESS_STORAGE_KEY = "arrowpush.progress.unreadable";
export const DAILY_IN_PROGRESS_STORAGE_KEY = "arrowpush.dailyInProgress";

/** The part of the browser's Storage interface used here. */
export interface ProgressStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export type ThemeSetting = "auto" | "light" | "dark";

export interface RunRecord {
  readonly reactionVersionRef: string;
  readonly mode: SessionMode;
  /** ISO time; with the ref, identifies the run. */
  readonly startedAt: string;
  readonly stepResults: readonly StepResult[];
  /** A checkpoint run's problem set, "<trackSlug>/<problemSetSlug>" (item 9c). */
  readonly problemSetRef?: string;
  /** A Master run's step, "<weekStart>/<stepNumber>" (docs/schema-design.md §6.3). */
  readonly masterStepRef?: string;
  /** A Review play for a mistake retest: the mistake family it retested (SPEC §1 "Review"). */
  readonly retestedMistakeFamily?: string;
}

export interface DailyResult {
  readonly reactionVersionRef: string;
  readonly puzzleNumber: number;
  /** The daily run's startedAt, to find it among the runs. */
  readonly runStartedAt: string;
  readonly shareGrid: string;
  readonly score: number;
}

export interface ProgressSettings {
  readonly theme: ThemeSetting;
  /** The Progress page's "Send anonymous usage counts" toggle; absent means on. */
  readonly sendAnonymousUsageCounts?: boolean;
}

/**
 * A deck (SPEC §5, "Decks"): the learner's own named, ordered list of reaction slugs, played at
 * their latest versions. Made and changed in learner/customDecks/.
 */
export interface Deck {
  /** Random, only for the device's own routes (never in a deck link). */
  readonly deckId: string;
  readonly name: string;
  /** In the deck's order; no repeats; at most 60. */
  readonly reactionSlugs: readonly string[];
  /** ISO times. Import keeps the deck with the later updatedAt. */
  readonly createdAt: string;
  readonly updatedAt: string;
}

/** The progress, with the weekly return ping's attempted weeks (all optional). */
export interface LearnerProgress extends AttemptedWeeks {
  readonly formatVersion: 1;
  readonly runs: readonly RunRecord[];
  readonly dateToDailyResult: Readonly<Record<string, DailyResult>>;
  readonly settings: ProgressSettings;
  /** The last problem set touched, "<trackSlug>/<problemSetSlug>", for Home (item 9b). */
  readonly lastProblemSetRef?: string;
  /** The learner's decks, in the order they were made (absent: none yet). */
  readonly decks?: readonly Deck[];
  /** Start here's tutorial has opened on this device (SPEC §5, "Start here"); absent before. */
  readonly startHereShown?: true;
  /** Master has been opened on this device, so its tab's New label goes (SPEC §1). */
  readonly masterOpened?: true;
}

export interface DailyInProgress {
  readonly formatVersion: 1;
  /** The learner's local date the puzzle was started on; the result counts for it. */
  readonly localDate: string;
  readonly puzzleNumber: number;
  readonly reactionVersionRef: string;
  readonly startedAt: string;
  readonly snapshot: SessionSnapshot;
}

/** The progress fields of the weekly return ping (attemptedWeeks.ts). */
const ATTEMPTED_WEEK_FIELD_NAMES = [
  "firstAttemptedUtcWeek",
  "lastAttemptedUtcWeek",
  "attemptedUtcWeekBeforeLast",
  "lastPingedUtcWeek",
  "arrivedThroughSharedLink",
] as const satisfies readonly (keyof AttemptedWeeks)[];

const PROGRESS_SCHEMA_ID = "urn:mech-training:schema:progress:1";
const ajv = new Ajv2020({ allErrors: true });
ajv.addSchema(progressSchemaJson);
const isValidProgress = ajv.getSchema(PROGRESS_SCHEMA_ID);
const isValidDailyInProgress = ajv.compile({
  $ref: `${PROGRESS_SCHEMA_ID}#/$defs/dailyInProgress`,
});

/** The text parsed as JSON, or undefined when it is not JSON. */
function parsedJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

export function emptyProgress(): LearnerProgress {
  return { formatVersion: 1, runs: [], dateToDailyResult: {}, settings: { theme: "auto" } };
}

/** The saved progress; empty when there is none, or when it cannot be read (kept aside). */
export function readProgress(storage: ProgressStorage): LearnerProgress {
  const text = storage.getItem(PROGRESS_STORAGE_KEY);
  if (text === null) {
    return emptyProgress();
  }
  const saved = progressFromText(text);
  if (saved !== null) {
    return saved;
  }
  storage.setItem(UNREADABLE_PROGRESS_STORAGE_KEY, text);
  return emptyProgress();
}

/** The text as progress, or null when it is not JSON matching schema/progress.schema.json. */
export function progressFromText(text: string): LearnerProgress | null {
  const parsed = parsedJson(text);
  return isValidProgress?.(parsed) === true ? (parsed as LearnerProgress) : null;
}

export function writeProgress(storage: ProgressStorage, progress: LearnerProgress): void {
  storage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(progress));
}

/** The progress with `run` added; a run with the same ref and start time is replaced. */
export function withRun(progress: LearnerProgress, run: RunRecord): LearnerProgress {
  const others = progress.runs.filter(
    (kept) =>
      kept.reactionVersionRef !== run.reactionVersionRef || kept.startedAt !== run.startedAt,
  );
  return { ...progress, runs: [...others, run] };
}

export function withDailyResult(
  progress: LearnerProgress,
  localDate: string,
  dailyResult: DailyResult,
): LearnerProgress {
  return {
    ...progress,
    dateToDailyResult: { ...progress.dateToDailyResult, [localDate]: dailyResult },
  };
}

export function withTheme(progress: LearnerProgress, theme: ThemeSetting): LearnerProgress {
  return { ...progress, settings: { ...progress.settings, theme } };
}

/** Whether the learner allows the weekly return ping (on unless turned off). */
export function sendsAnonymousUsageCounts(progress: LearnerProgress): boolean {
  return progress.settings.sendAnonymousUsageCounts ?? true;
}

export function withSendAnonymousUsageCounts(
  progress: LearnerProgress,
  sendAnonymousUsageCounts: boolean,
): LearnerProgress {
  return { ...progress, settings: { ...progress.settings, sendAnonymousUsageCounts } };
}

/**
 * The attempted weeks: those stored, or, for progress saved before they existed, worked out from
 * its runs and daily results (attemptedWeeksFromHistory).
 */
export function attemptedWeeksOf(progress: LearnerProgress): AttemptedWeeks {
  const storedWeeks = Object.fromEntries(
    ATTEMPTED_WEEK_FIELD_NAMES.flatMap((fieldName) => {
      const fieldValue = progress[fieldName];
      return fieldValue === undefined ? [] : [[fieldName, fieldValue]];
    }),
  ) as AttemptedWeeks;
  if (storedWeeks.firstAttemptedUtcWeek !== undefined) {
    return storedWeeks;
  }
  const { lastPingedUtcWeek, arrivedThroughSharedLink } = storedWeeks;
  return {
    ...attemptedWeeksFromHistory(
      progress.runs.map((run) => run.startedAt),
      Object.keys(progress.dateToDailyResult),
    ),
    ...(lastPingedUtcWeek === undefined ? {} : { lastPingedUtcWeek }),
    ...(arrivedThroughSharedLink === undefined ? {} : { arrivedThroughSharedLink }),
  };
}

/** The progress with its attempted weeks replaced by `attemptedWeeks`. */
export function withAttemptedWeeks(
  progress: LearnerProgress,
  attemptedWeeks: AttemptedWeeks,
): LearnerProgress {
  const progressWithoutWeeks = Object.fromEntries(
    Object.entries(progress).filter(
      ([fieldName]) => !(ATTEMPTED_WEEK_FIELD_NAMES as readonly string[]).includes(fieldName),
    ),
  ) as unknown as LearnerProgress;
  return { ...progressWithoutWeeks, ...attemptedWeeks };
}

/** The progress with `lastProblemSetRef` ("<trackSlug>/<problemSetSlug>") recorded. */
export function withLastProblemSetRef(
  progress: LearnerProgress,
  lastProblemSetRef: string,
): LearnerProgress {
  return { ...progress, lastProblemSetRef };
}

/** The progress with Master marked as opened, so its tab's New label goes. */
export function withMasterOpened(progress: LearnerProgress): LearnerProgress {
  return { ...progress, masterOpened: true };
}

/** The progress with Start here's tutorial marked as opened, so it never opens by itself again. */
export function withStartHereShown(progress: LearnerProgress): LearnerProgress {
  return { ...progress, startHereShown: true };
}

/** The run a daily result was saved from, if it is among the runs. */
export function runOfDailyResult(
  progress: LearnerProgress,
  dailyResult: DailyResult,
): RunRecord | null {
  return (
    progress.runs.find(
      (run) =>
        run.reactionVersionRef === dailyResult.reactionVersionRef &&
        run.startedAt === dailyResult.runStartedAt,
    ) ?? null
  );
}

/** The runs, newest first (by start time). */
export function runsNewestFirst(progress: LearnerProgress): RunRecord[] {
  return [...progress.runs].sort((one, other) => other.startedAt.localeCompare(one.startedAt));
}

/** The unfinished daily puzzle; null when there is none or it cannot be read (then removed). */
export function readDailyInProgress(storage: ProgressStorage): DailyInProgress | null {
  const text = storage.getItem(DAILY_IN_PROGRESS_STORAGE_KEY);
  if (text === null) {
    return null;
  }
  const saved = parsedJson(text);
  if (isValidDailyInProgress(saved)) {
    return saved as DailyInProgress;
  }
  storage.removeItem(DAILY_IN_PROGRESS_STORAGE_KEY);
  return null;
}

export function writeDailyInProgress(storage: ProgressStorage, saved: DailyInProgress): void {
  storage.setItem(DAILY_IN_PROGRESS_STORAGE_KEY, JSON.stringify(saved));
}

export function clearDailyInProgress(storage: ProgressStorage): void {
  storage.removeItem(DAILY_IN_PROGRESS_STORAGE_KEY);
}

/**
 * The run to save for a session started at `startedAt` (ISO time). `problemSetRef`: the
 * checkpoint the run was played in, "<trackSlug>/<problemSetSlug>", or null.
 */
export function runRecordOf(
  session: StepSession,
  startedAt: string,
  problemSetRef: string | null = null,
): RunRecord {
  const { reactionSlug, reactionVersion } = session.reaction;
  const run: RunRecord = {
    reactionVersionRef: reactionVersionRef(reactionSlug, reactionVersion),
    mode: session.mode,
    startedAt,
    stepResults: session.stepResults,
  };
  return problemSetRef === null ? run : { ...run, problemSetRef };
}
