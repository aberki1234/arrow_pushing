/**
 * Whether Start here's tutorial opens by itself (SPEC §5, "Start here"): on a device with no
 * finished run (a run is saved only when it finishes) that has not seen it yet, except on arrival
 * through a shared link, where the learner plays what was sent.
 */
import type { LearnerProgress } from "../learnerProgress/learnerProgress.js";

export function opensStartHereByItself(
  progress: LearnerProgress,
  openedSharedLink: boolean,
): boolean {
  return progress.runs.length === 0 && progress.startHereShown !== true && !openedSharedLink;
}
