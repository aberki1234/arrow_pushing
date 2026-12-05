/**
 * Master's reactions stay hidden until their week (docs/SPEC.md §1 "Master", owner 2026-12-05):
 * a reaction used by a challenge whose week has not started is not in Practice, search, decks,
 * related reactions or the daily, so its name cannot be seen before its week. It joins the
 * library once its week starts. A reaction also used by a challenge already shown is public
 * already and is never hidden; one the daily calendar already named stays in the library (the
 * build keeps queued reactions out of new daily picks).
 */
import type { Catalogue, CatalogueMasterChallenge } from "./catalogueReading.js";
import { splitReactionVersionRef } from "./reactionVersionRefs.js";
import { masterCalendarWeeks, type MasterCalendar } from "./masterCalendar.js";

/** The parts of a catalogue the hiding reads. */
export interface MasterCatalogue extends MasterCalendar {
  readonly masterChallenges?: readonly CatalogueMasterChallenge[];
}

function shownChallengeSlugs(catalogue: MasterCatalogue, currentWeekStart: string): Set<string> {
  return new Set(
    masterCalendarWeeks(catalogue, currentWeekStart).flatMap((week) =>
      week.challengeSlug === null ? [] : [week.challengeSlug],
    ),
  );
}

function reactionSlugsOf(challenges: readonly CatalogueMasterChallenge[]): Set<string> {
  return new Set(
    challenges.flatMap((challenge) => challenge.steps.map((step) => step.reactionSlug)),
  );
}

/** The reactions of challenges whose week starts after `currentWeekStart`. */
export function masterHiddenReactionSlugs(
  catalogue: MasterCatalogue,
  currentWeekStart: string,
): Set<string> {
  const shown = shownChallengeSlugs(catalogue, currentWeekStart);
  const challenges = catalogue.masterChallenges ?? [];
  const publicSlugs = reactionSlugsOf(challenges.filter((each) => shown.has(each.challengeSlug)));
  const queuedSlugs = reactionSlugsOf(challenges.filter((each) => !shown.has(each.challengeSlug)));
  return new Set([...queuedSlugs].filter((slug) => !publicSlugs.has(slug)));
}

/** The catalogue without the hidden reactions (the daily calendar's reactions are kept). */
export function withoutHiddenMasterReactions(
  catalogue: Catalogue,
  currentWeekStart: string,
): Catalogue {
  const hidden = masterHiddenReactionSlugs(catalogue, currentWeekStart);
  if (hidden.size === 0) {
    return catalogue;
  }
  const dailySlugs = new Set(
    Object.values(catalogue.dateToDailyReactionVersionRef).map(
      (ref) => splitReactionVersionRef(ref)[0],
    ),
  );
  return {
    ...catalogue,
    reactions: catalogue.reactions.filter(
      (reaction) => !hidden.has(reaction.reactionSlug) || dailySlugs.has(reaction.reactionSlug),
    ),
  };
}
