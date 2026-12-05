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
 *   * The unshown order is the ready queue without the challenges of frozen weeks. A challenge
 *     run for several weeks (the queue's challengeSlugToWeekCount; owner, 2026-12-05) stays in
 *     it, once per week still to run, so the following weeks show it again.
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
  challengeSlugToWeekCount: Readonly<Record<string, number>> = {},
): FrozenMasterCalendar {
  const frozen: Record<string, string | null> = {
    ...previousCalendar.weekStartToMasterChallengeSlug,
  };
  const shownWeekCount = new Map<string, number>();
  const show = (challengeSlug: string): void => {
    shownWeekCount.set(challengeSlug, (shownWeekCount.get(challengeSlug) ?? 0) + 1);
  };
  Object.values(frozen).forEach((slug) => {
    if (slug !== null) {
      show(slug);
    }
  });
  const unshown = (): string[] =>
    readyQueue.flatMap((challengeSlug) => {
      const weeksLeft =
        (challengeSlugToWeekCount[challengeSlug] ?? 1) - (shownWeekCount.get(challengeSlug) ?? 0);
      return Array.from({ length: Math.max(0, weeksLeft) }, () => challengeSlug);
    });
  const currentWeek = masterWeekStartOf(new Date(`${buildDate}T00:00:00Z`));
  const lastFrozen = Object.keys(frozen).sort().at(-1);
  const firstWeekToFreeze = lastFrozen === undefined ? currentWeek : addWeeks(lastFrozen, 1);
  for (let week = firstWeekToFreeze; week <= currentWeek; week = addWeeks(week, 1)) {
    const projected = masterChallengeSlugForWeek(previousCalendar, week);
    const challengeSlug = projected ?? (week === currentWeek ? (unshown()[0] ?? null) : null);
    if (challengeSlug === null && lastFrozen === undefined) {
      break; // a new calendar waits for its first challenge
    }
    frozen[week] = challengeSlug;
    if (challengeSlug !== null) {
      show(challengeSlug);
    }
  }
  return { weekStartToMasterChallengeSlug: frozen, unshownMasterChallengeSlugs: unshown() };
}
