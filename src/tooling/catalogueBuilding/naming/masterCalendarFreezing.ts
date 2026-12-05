/**
 * Freeze the Master weeks that have started (docs/schema-design.md §6.3).
 *
 * Rules
 *   * A frozen week is kept as it is.
 *   * Each week after the last frozen one, up to the build date's week, is frozen with the
 *     challenge learners were shown: the previous catalogue's projection (masterCalendar.ts).
 *     A past week shown nothing stays empty (null). The build date's week, if shown nothing,
 *     takes the first ready challenge of the queue.
 *   * A new calendar (no frozen week) starts in the build date's week, when the queue has a
 *     ready challenge.
 *   * The unshown order is the ready queue without the challenges of frozen weeks.
 * "Ready": the challenge file is clean and every step's reaction is published.
 */
import {
  type MasterCalendar,
  addWeeks,
  masterChallengeSlugForWeek,
  masterWeekStartOf,
} from "../../../core/catalogue/masterCalendar.js";

export interface FrozenMasterCalendar {
  readonly weekStartToMasterChallengeSlug: Readonly<Record<string, string | null>>;
  readonly unshownMasterChallengeSlugs: readonly string[];
}

export function frozenMasterCalendar(
  previousCalendar: MasterCalendar,
  readyQueue: readonly string[],
  buildDate: string,
): FrozenMasterCalendar {
  const frozen: Record<string, string | null> = {
    ...previousCalendar.weekStartToMasterChallengeSlug,
  };
  const shown = new Set(Object.values(frozen).filter((slug) => slug !== null));
  const firstReadyNotShown = (): string | null =>
    readyQueue.find((challengeSlug) => !shown.has(challengeSlug)) ?? null;
  const currentWeek = masterWeekStartOf(new Date(`${buildDate}T00:00:00Z`));
  const lastFrozen = Object.keys(frozen).sort().at(-1);
  const firstWeekToFreeze = lastFrozen === undefined ? currentWeek : addWeeks(lastFrozen, 1);
  for (let week = firstWeekToFreeze; week <= currentWeek; week = addWeeks(week, 1)) {
    const projected = masterChallengeSlugForWeek(previousCalendar, week);
    const challengeSlug = projected ?? (week === currentWeek ? firstReadyNotShown() : null);
    if (challengeSlug === null && lastFrozen === undefined) {
      break; // a new calendar waits for its first challenge
    }
    frozen[week] = challengeSlug;
    if (challengeSlug !== null) {
      shown.add(challengeSlug);
    }
  }
  return {
    weekStartToMasterChallengeSlug: frozen,
    unshownMasterChallengeSlugs: readyQueue.filter((challengeSlug) => !shown.has(challengeSlug)),
  };
}
