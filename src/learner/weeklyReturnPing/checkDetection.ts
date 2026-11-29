/**
 * Whether a step session's move was a check (docs/SPEC.md §5, "Weekly return ping": an active
 * week is one with at least one check).
 *
 * Rule: a check is an arrow check or a stereo check that was assessed, right or wrong. Each one
 * stores a new assessment (lastAssessment or lastStereoAssessment). Drawing, hints, "Next step"
 * and a check refused for having no arrows (or no stereo answer) store none, and are not checks.
 */
import type { StepSession } from "../stepSession/stepSession.js";

/** Whether going from `previousSession` to `nextSession` was a check. */
export function sessionMadeCheck(previousSession: StepSession, nextSession: StepSession): boolean {
  const newArrowAssessment =
    nextSession.lastAssessment !== null &&
    nextSession.lastAssessment !== previousSession.lastAssessment;
  const newStereoAssessment =
    nextSession.lastStereoAssessment !== null &&
    nextSession.lastStereoAssessment !== previousSession.lastStereoAssessment;
  return newArrowAssessment || newStereoAssessment;
}
