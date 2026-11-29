/**
 * The author drawing arrows on one state of the draft: taps become curved arrows by the same
 * picking rules the learner has (stepSession/arrowPicking.ts: π electrons first, then σ; an atom
 * either end of a source bond could bond to asks which atom forms the bond), but on any state,
 * including one no step leaves yet. The
 * arrows then become a step with stepGeneration.addArrowStep().
 */
import type { CurvedArrow } from "../../../core/arrowNotation/curvedArrowNotation.js";
import { stateGraphFromMappedSmiles } from "../../../core/stateGraphs/mappedSmilesReading.js";
import type { StateGraph } from "../../../core/stateGraphs/stateGraph.js";
import {
  type ArrowType,
  NOTHING_PICKED,
  type PickingProgress,
  type TappedPlace,
  tapWhilePicking,
} from "../../../learner/stepSession/arrowPicking.js";
import { type ReactionDocument, statesOf } from "../draft/reactionDraft.js";
import { isRecord } from "../../../core/jsonValues/jsonValues.js";

export interface ArrowDrawing extends PickingProgress {
  readonly stateId: string;
  readonly graph: StateGraph;
  readonly arrowType: ArrowType;
  readonly drawnArrows: readonly CurvedArrow[];
}

/** No arrows yet; fish-hooks first in a reaction classed as radical. */
export function startArrowDrawing(document: ReactionDocument, stateId: string): ArrowDrawing {
  const state = statesOf(document)[stateId];
  if (!isRecord(state)) {
    throw new Error(`no state "${stateId}"`);
  }
  const classes = Array.isArray(document.reactionClasses) ? document.reactionClasses : [];
  return {
    stateId,
    graph: stateGraphFromMappedSmiles(String(state.mappedSmiles)),
    arrowType: classes.includes("radical") ? "fishHook" : "pair",
    drawnArrows: [],
    ...NOTHING_PICKED,
  };
}

/** A tap picks the source, then the destination (asking which atom forms a bond if need be). */
export function tapPlace(drawing: ArrowDrawing, tapped: TappedPlace): ArrowDrawing {
  const tap = tapWhilePicking(
    drawing.graph,
    drawing,
    tapped,
    drawing.arrowType,
    drawing.drawnArrows,
  );
  return tap.tapOutcome === "arrow"
    ? { ...drawing, ...NOTHING_PICKED, drawnArrows: [...drawing.drawnArrows, tap.curvedArrow] }
    : { ...drawing, ...tap.progress };
}

/** Esc: drop the picked source. */
export function cancelPick(drawing: ArrowDrawing): ArrowDrawing {
  return { ...drawing, ...NOTHING_PICKED };
}

export function undoArrow(drawing: ArrowDrawing): ArrowDrawing {
  return { ...cancelPick(drawing), drawnArrows: drawing.drawnArrows.slice(0, -1) };
}

export function clearArrows(drawing: ArrowDrawing): ArrowDrawing {
  return { ...cancelPick(drawing), drawnArrows: [] };
}

export function setArrowType(drawing: ArrowDrawing, arrowType: ArrowType): ArrowDrawing {
  return { ...cancelPick(drawing), arrowType };
}
