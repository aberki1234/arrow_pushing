/**
 * Whether Start here's tutorial opens by itself (SPEC §5, "Start here"): on a device with no
 * finished run (a run is saved only when it finishes) that has not seen it yet, landing on Home.
 * Not on arrival through a shared link, nor on a link to another page (#/daily, a deck link):
 * the learner plays what they came for.
 */
import type { LearnerProgress } from "../learnerProgress/learnerProgress.js";

export interface SiteArrival {
  /** The address carries the Share button's mark (?via=share). */
  readonly openedSharedLink: boolean;
  /** The address is the site's Home (no route, or one that is not known). */
  readonly landsOnHome: boolean;
}

export function opensStartHereByItself(progress: LearnerProgress, arrival: SiteArrival): boolean {
  return (
    progress.runs.length === 0 &&
    progress.startHereShown !== true &&
    !arrival.openedSharedLink &&
    arrival.landsOnHome
  );
}
