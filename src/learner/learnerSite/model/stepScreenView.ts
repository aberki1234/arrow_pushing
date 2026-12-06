/**
 * What the step screen shows, worked out from a step session: the step tiles, the line under the
 * canvas, the feedback panel and the drawing of the current state. Pure, so the Svelte
 * components only render it.
 */
import type { ReactionContext } from "../../../core/learnerReports/learnerReportCheck.js";
import { formingAtomChoicePrompt } from "../../stepSession/arrowDescriptions.js";
import { graphOf } from "../../../core/attemptAssessment/preparedReaction.js";
import { reactionScale } from "../../../drawing/moleculeDrawing/shared/drawingLayout.js";
import {
  type PickTarget,
  type StateDrawing,
  drawState,
} from "../../../drawing/moleculeDrawing/state/stateDrawing.js";
import type { TappedPlace } from "../../stepSession/arrowPicking.js";
import type { Point } from "../../../drawing/moleculeDrawing/shared/planeGeometry.js";
import type { ArrowTurn } from "../../../drawing/moleculeDrawing/state/curvedArrowGeometry.js";
import { stepArrowTurn } from "../../../drawing/moleculeDrawing/state/stepArrowTurn.js";
import {
  type DestinationTarget,
  destinationTargets,
} from "../../stepSession/destinationTargets.js";
import {
  type FeedbackText,
  feedbackForAssessment,
  feedbackForStereoAssessment,
} from "../../stepSession/feedbackText.js";
import {
  type SessionReaction,
  type SessionState,
  preferredArrowStepsFrom,
  stepsLeaving,
} from "../../stepSession/sessionReaction.js";
import type { StepOutcome, StepSession } from "../../stepSession/stepSession.js";

/** done (✓ first try, ~ after a retry or hint, ✕ missed), the current step, or one ahead. */
export type StepTileKind = "firstTry" | "helped" | "missed" | "current" | "ahead";

const OUTCOME_TO_TILE: Readonly<
  Record<StepOutcome, { stepTileKind: StepTileKind; tileText: string; spoken: string }>
> = {
  firstTry: { stepTileKind: "firstTry", tileText: "✓", spoken: "first try" },
  afterRetry: { stepTileKind: "helped", tileText: "~", spoken: "with help" },
  afterHint: { stepTileKind: "helped", tileText: "~", spoken: "with help" },
  missed: { stepTileKind: "missed", tileText: "✕", spoken: "missed" },
};

export interface StepTile {
  readonly stepTileKind: StepTileKind;
  /** ✓, ~ or the step's number. */
  readonly tileText: string;
  readonly accessibleName: string;
}

function stateOf(reaction: SessionReaction, stateId: string): SessionState {
  const state = reaction.stateIdToState.get(stateId);
  if (state === undefined) {
    throw new Error(`the reaction has no state "${stateId}"`);
  }
  return state;
}

/** Pixels per coordinate unit for the whole reaction (from its start state). */
export function drawingScaleOf(reaction: SessionReaction): number {
  const start = stateOf(reaction, reaction.startStateId);
  return reactionScale(
    graphOf(reaction.prepared, reaction.startStateId),
    start.displayFields.mapNumberToCoordinates,
  );
}

/**
 * The drawing of one state. It depends on nothing a tap changes, so the screen derives it from
 * the reaction and the state id alone and keeps it while arrows are drawn (issue #1).
 */
export function stateDrawingOf(
  reaction: SessionReaction,
  stateId: string,
  scale: number,
): StateDrawing {
  return drawState(
    graphOf(reaction.prepared, stateId),
    stateOf(reaction, stateId).displayFields,
    scale,
    {
      spectatorMapNumbers: reaction.spectatorMapNumbers,
      abbreviatedGroups: reaction.abbreviatedGroups,
    },
  );
}

export function currentStateDrawing(session: StepSession, scale: number): StateDrawing {
  return stateDrawingOf(session.reaction, session.currentStateId, scale);
}

/** Arrow steps still ahead after the steps taken (the current one included while drawing). */
function stepsAhead(session: StepSession): number {
  const stepDone = session.phase === "stepCorrect" || session.phase === "stepMissed";
  if (stepDone && session.currentStep !== null) {
    return preferredArrowStepsFrom(session.reaction, session.currentStep.toStateId);
  }
  return preferredArrowStepsFrom(session.reaction, session.currentStateId);
}

/** Tiles for the steps taken, the current one, and those left on the preferred route. */
export function stepTiles(session: StepSession): StepTile[] {
  const doneTiles = session.stepResults.map((stepResult, position): StepTile => {
    const { stepTileKind, tileText, spoken } = OUTCOME_TO_TILE[stepResult.stepOutcome];
    return { stepTileKind, tileText, accessibleName: `Step ${String(position + 1)}: ${spoken}` };
  });
  const ahead = stepsAhead(session);
  const aheadTiles = Array.from({ length: ahead }, (unusedEntry, offset): StepTile => {
    const stepNumber = doneTiles.length + offset + 1;
    const isCurrent =
      offset === 0 && (session.phase === "drawing" || session.phase === "stereoQuestion");
    return {
      stepTileKind: isCurrent ? "current" : "ahead",
      tileText: String(stepNumber),
      accessibleName: `Step ${String(stepNumber)}: ${isCurrent ? "current" : "ahead"}`,
    };
  });
  return [...doneTiles, ...aheadTiles];
}

/** The arrow step being drawn (or just done), from 1, and the route's length so far. */
function stepPositionOf(session: StepSession): { stepNumber: number; stepCount: number } {
  const taken = session.stepResults.length;
  const stepCount = taken + stepsAhead(session);
  const current =
    session.phase === "drawing" ||
    session.phase === "changeEvent" ||
    session.phase === "stereoQuestion"
      ? taken + 1
      : taken;
  return { stepNumber: Math.min(current, stepCount), stepCount };
}

/** "Step 2 of 3": the arrow step being drawn (or just done) and the route's length so far. */
export function stepCounterText(session: StepSession): string {
  const { stepNumber, stepCount } = stepPositionOf(session);
  return `Step ${String(stepNumber)} of ${String(stepCount)}`;
}

/** What a learner report from this step screen attaches (docs/SPEC.md §5, "Feedback form"). */
export function reactionContextOf(session: StepSession): ReactionContext {
  const { stepNumber, stepCount } = stepPositionOf(session);
  return {
    reactionSlug: session.reaction.reactionSlug,
    versionNumber: session.reaction.reactionVersion,
    mode: session.mode,
    // At least step 1 of 1, so the context always passes the server's check.
    stepNumber: Math.max(1, stepNumber),
    stepCount: Math.max(1, stepCount, stepNumber),
  };
}

/** The instruction under the canvas. */
export function canvasInstruction(session: StepSession): string {
  switch (session.phase) {
    case "stepCorrect":
      return "Correct. Press Next step to continue from the new structure.";
    case "stepMissed":
      return "Out of attempts: the arrows are shown dashed. Press Next step to continue.";
    case "changeEvent":
      return "Nothing to draw here. Press Continue.";
    case "complete":
      return "Mechanism complete.";
    case "stereoQuestion":
      return "Tap each highlighted centre to switch between a wedge and a dash, then check.";
    case "drawing":
      if (session.formingAtomChoice !== null) {
        return formingAtomChoicePrompt(session.formingAtomChoice);
      }
      return session.pendingSource === null
        ? "Choose a source of electrons: a lone pair, a bond or an unpaired electron."
        : "Now tap where the electrons go: an atom or a bond. Esc cancels.";
  }
}

/** The feedback panel's text for phases that do not depend on a check. */
function phaseFeedback(session: StepSession): FeedbackText | null {
  switch (session.phase) {
    case "changeEvent": {
      const caption = session.currentStep?.caption ?? "";
      return {
        feedbackTone: "neutral",
        heading: "Something changes",
        paragraphs: [caption === "" ? "New molecules join the mixture." : caption],
      };
    }
    case "complete":
      return {
        feedbackTone: "good",
        heading: "Mechanism complete",
        paragraphs: [session.reaction.mechanismSummary],
      };
    case "stepMissed": {
      const explanation = session.currentStep?.explanationAfterStep ?? "";
      return {
        feedbackTone: "wrong",
        heading: "Out of attempts",
        paragraphs: [
          "The arrows for this step are shown dashed.",
          ...(explanation === "" ? [] : [explanation]),
        ],
      };
    }
    default:
      return null;
  }
}

/** The feedback panel during a stereo question, and after it is answered right. */
function stereoFeedback(session: StepSession): FeedbackText {
  if (session.lastStereoAssessment === null) {
    return {
      feedbackTone: "good",
      heading: "Arrows correct",
      paragraphs: ["Now draw the product's stereochemistry: tap each highlighted centre."],
    };
  }
  return feedbackForStereoAssessment(
    session.lastStereoAssessment,
    session.currentStep?.explanationAfterStep ?? "",
  );
}

/** The feedback panel: a refused tap, a change event, the end, or the last check. */
export function feedbackPanelText(session: StepSession): FeedbackText {
  if (session.pickMessage !== null) {
    return { feedbackTone: "neutral", heading: "Hold on", paragraphs: [session.pickMessage] };
  }
  const forPhase = phaseFeedback(session);
  if (forPhase !== null) {
    return forPhase;
  }
  if (session.phase === "stereoQuestion" || session.lastStereoAssessment !== null) {
    return stereoFeedback(session);
  }
  if (session.lastAssessment !== null) {
    const explanation =
      session.phase === "stepCorrect" ? (session.currentStep?.explanationAfterStep ?? "") : "";
    return feedbackForAssessment(session.lastAssessment, explanation);
  }
  return {
    feedbackTone: "neutral",
    heading: "Ready",
    paragraphs: ["Draw the arrows, then press Check."],
  };
}

/**
 * The result line of the step action bar (issue #30): the feedback panel's heading and first
 * paragraph, so on a phone, where the bar is pinned to the bottom of the screen, the learner sees
 * what a check (or a refused tap) said without scrolling down to the panel.
 */
export interface StepActionBarResultLine {
  readonly feedbackTone: FeedbackText["feedbackTone"];
  readonly heading: string;
  /** The panel's first paragraph; "" when it has none. */
  readonly firstParagraph: string;
}

/**
 * The step action bar's result line, or null while nothing has happened yet in the step (the
 * panel's "Ready", which only repeats the instruction under the canvas).
 */
export function stepActionBarResultLineOf(session: StepSession): StepActionBarResultLine | null {
  const nothingHappenedYet =
    session.phase === "drawing" && session.pickMessage === null && session.lastAssessment === null;
  if (nothingHappenedYet) {
    return null;
  }
  const feedback = feedbackPanelText(session);
  return {
    feedbackTone: feedback.feedbackTone,
    heading: feedback.heading,
    firstParagraph: feedback.paragraphs[0] ?? "",
  };
}

/** What a tap on a pick target means to the step session. */
export function tappedPlaceOf(target: PickTarget): TappedPlace {
  const [first = 0, second = 0] = target.mapNumbers;
  return target.targetKind === "bond"
    ? { placeKind: target.targetKind, mapNumbers: [first, second] }
    : { placeKind: target.targetKind, mapNumber: first };
}

function samePlace(first: TappedPlace, second: TappedPlace): boolean {
  if (first.placeKind === "bond" || second.placeKind === "bond") {
    const mapNumbersOf = (place: TappedPlace): string =>
      place.placeKind === "bond"
        ? [...place.mapNumbers].sort((low, high) => low - high).join("-")
        : "";
    return first.placeKind === second.placeKind && mapNumbersOf(first) === mapNumbersOf(second);
  }
  return first.placeKind === second.placeKind && first.mapNumber === second.mapNumber;
}

/**
 * The pick targets Start here's tutorial rings (learner/startHere/tutorialGuidance.ts): those
 * whose place is ringed, with one ring for a lone pair (owner, 2026-12-05: overlapping rings on
 * every pair looked awkward): the pair nearest `near` (where the arrow starts), else the first.
 */
export function ringedTargetsOf(
  drawing: StateDrawing,
  ringedPlaces: readonly TappedPlace[],
  near: Point | null = null,
): PickTarget[] {
  const distance = (target: PickTarget): number =>
    near === null ? 0 : Math.hypot(target.center.x - near.x, target.center.y - near.y);
  return ringedPlaces.flatMap((place) => {
    const matching = drawing.pickTargets.filter((target) =>
      samePlace(tappedPlaceOf(target), place),
    );
    if (place.placeKind !== "lonePair") {
      return matching;
    }
    const [nearest] = [...matching].sort((first, second) => distance(first) - distance(second));
    return nearest === undefined ? [] : [nearest];
  });
}

/** Where the picked source's electrons can go (point and snap), or null with no source picked. */
export function destinationsOf(
  session: StepSession,
  drawing: StateDrawing,
): DestinationTarget[] | null {
  if (session.phase !== "drawing" || session.pendingSource === null) {
    return null;
  }
  return destinationTargets(drawing, graphOf(session.reaction.prepared, session.currentStateId), {
    source: session.pendingSource,
    arrowType: session.arrowType,
    drawnArrows: session.drawnArrows,
    formingAtomChoice: session.formingAtomChoice,
    arrowTurn: arrowTurnOf(session, drawing),
  });
}

/**
 * The way every arrow on the canvas turns (issue #34): worked out from the canonical arrows of
 * the step being drawn (the one just checked or missed, else the preferred step from here), so
 * it stays put while the learner draws.
 */
export function arrowTurnOf(session: StepSession, drawing: StateDrawing): ArrowTurn | undefined {
  const canonicalArrows =
    session.currentStep?.canonicalArrows ??
    stepsLeaving(session.reaction, session.currentStateId)[0]?.canonicalArrows ??
    [];
  return stepArrowTurn(drawing, canonicalArrows);
}
