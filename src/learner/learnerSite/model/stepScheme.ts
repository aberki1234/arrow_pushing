/**
 * The reaction drawn above the step canvas (item 6, conditions shown prominently; decided
 * 2026-12-05 from the prototype's variant A): the start state as the cards draw it, the
 * conditions over the arrow and a "?" box. On a narrow screen the whole reaction must still be
 * seen: the conditions keep their size and only the structures shrink; when they would shrink
 * too far beside the arrow, the arrow and the "?" move to a second line.
 */
import type { SchemeState } from "../../../core/catalogue/catalogueReading.js";
import type { SessionReaction } from "../../stepSession/sessionReaction.js";

/** The structures' size on a wide screen, against the cards' (1). */
export const STEP_SCHEME_LARGEST_STRUCTURE_SCALE = 1.35;
/** Below this, the structures take a line of their own and the arrow goes under them. */
export const STEP_SCHEME_SMALLEST_ONE_LINE_SCALE = 0.75;
/** The structures never shrink further, however narrow the screen. */
export const STEP_SCHEME_SMALLEST_STRUCTURE_SCALE = 0.3;

export interface StepSchemeWidths {
  /** The width the scheme has to fit in, in CSS pixels. */
  readonly availableWidth: number;
  /** The structures' total width at scale 1 (0: not measured yet). */
  readonly structuresWidth: number;
  /** The "+" signs between the structures: they stay on the structures' line. */
  readonly plusesWidth: number;
  /** The arrow with its conditions and the "?" box. */
  readonly otherWidth: number;
}

export interface StepSchemeLayout {
  readonly structureScale: number;
  readonly wrapsBeforeArrow: boolean;
}

export function stepSchemeLayout(widths: StepSchemeWidths): StepSchemeLayout {
  const { availableWidth, structuresWidth, plusesWidth, otherWidth } = widths;
  if (structuresWidth <= 0) {
    return { structureScale: STEP_SCHEME_LARGEST_STRUCTURE_SCALE, wrapsBeforeArrow: false };
  }
  const besideArrowScale = (availableWidth - plusesWidth - otherWidth) / structuresWidth;
  if (besideArrowScale >= STEP_SCHEME_SMALLEST_ONE_LINE_SCALE) {
    return { structureScale: withinScaleLimits(besideArrowScale), wrapsBeforeArrow: false };
  }
  return {
    structureScale: withinScaleLimits((availableWidth - plusesWidth) / structuresWidth),
    wrapsBeforeArrow: true,
  };
}

function withinScaleLimits(scale: number): number {
  return Math.min(
    STEP_SCHEME_LARGEST_STRUCTURE_SCALE,
    Math.max(STEP_SCHEME_SMALLEST_STRUCTURE_SCALE, scale),
  );
}

/** The reaction's start state, in the fields the scheme draws. */
export function startSchemeStateOf(reaction: SessionReaction): SchemeState {
  const start = reaction.stateIdToState.get(reaction.startStateId);
  if (start === undefined) {
    throw new Error(`the reaction has no state "${reaction.startStateId}"`);
  }
  const { mapNumberToCoordinates, bondToWedgeStyle } = start.displayFields;
  return {
    mappedSmiles: start.mappedSmiles,
    mapNumberToCoordinates,
    ...(bondToWedgeStyle === undefined ? {} : { bondToWedgeStyle }),
  };
}
