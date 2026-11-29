/** Tests for editorView.ts: what the editor page shows, worked out from the draft. */
import { describe, expect, it } from "vitest";
import { parseCurvedArrow } from "../../../core/arrowNotation/curvedArrowNotation.js";
import { newReactionDraft } from "../../reactionEditing/draft/reactionDraft.js";
import { exampleReaction } from "../../../testSupport/reactionEdits.js";
import { draftDrawing, drawnArrowsOn, mappedSmilesOf, patternArrowsOn } from "./editorView.js";
import { stateGraphFromMappedSmiles } from "../../../core/stateGraphs/mappedSmilesReading.js";
import { drawState } from "../../../drawing/moleculeDrawing/state/stateDrawing.js";
import {
  drawCurvedArrow,
  turnOf,
} from "../../../drawing/moleculeDrawing/state/curvedArrowGeometry.js";
import { stepArrowTurn } from "../../../drawing/moleculeDrawing/state/stepArrowTurn.js";

describe("draftDrawing", () => {
  it("draws any state of the draft at the reaction's scale, with pick targets", () => {
    const sn2 = exampleReaction("sn2-hydroxide-bromomethane.json");
    const { drawing, pixelsPerUnit } = draftDrawing(sn2, "products");
    expect(drawing.atoms.map((atom) => atom.mapNumber).sort()).toEqual([1, 2, 3, 4]);
    expect(drawing.pickTargets.length).toBeGreaterThan(4);
    expect(pixelsPerUnit).toBeGreaterThan(0);
    expect(draftDrawing(sn2, "reactants").pixelsPerUnit).toBe(pixelsPerUnit);
  });

  it("draws a new draft with no steps and no learner text", () => {
    const draft = newReactionDraft({
      reactionSlug: "test",
      title: "Test",
      startState: {
        mappedSmiles: "[OH-:1].[CH3:2][Br:3]",
        mapNumberToCoordinates: { "1": [-2, 0], "2": [0, 0], "3": [1.5, 0] },
      },
    });
    expect(draftDrawing(draft, "state-1").drawing.atoms).toHaveLength(3);
  });
});

describe("drawnArrowsOn", () => {
  it("gives a curve for each arrow", () => {
    const sn2 = exampleReaction("sn2-hydroxide-bromomethane.json");
    const { drawing } = draftDrawing(sn2, "reactants");
    const arrows = ["lp O1 -> σ O1-C2", "σ C2-Br3 -> lp Br3"].map(parseCurvedArrow);
    const drawn = drawnArrowsOn(drawing, arrows);
    expect(drawn).toHaveLength(2);
    expect(drawn[0]?.arrowClass).toBe("");
  });

  it("turns every arrow the step's way, so arrows that clash alone are kept apart", () => {
    const drawing = drawState(
      stateGraphFromMappedSmiles("[OH-:1].[H:3][OH2+:4]"),
      { mapNumberToCoordinates: { "1": [0, 0], "3": [3.57, 1.04], "4": [2.27, 0.29] } },
      37.33,
    );
    const arrows = ["lp O1 -> σ O1-H3", "σ H3-O4 -> lp O4"].map(parseCurvedArrow);
    const [attack] = arrows;
    if (attack === undefined) {
      throw new Error("expected an arrow");
    }
    const turn = stepArrowTurn(drawing, arrows);
    expect(turnOf(drawCurvedArrow(drawing, attack))).not.toBe(turn);
    expect(drawnArrowsOn(drawing, arrows).map(({ drawn }) => drawn)).toEqual(
      arrows.map((curvedArrow) => drawCurvedArrow(drawing, curvedArrow, turn)),
    );
  });
});

describe("mappedSmilesOf", () => {
  it("gives a state's mapped SMILES, or nothing for an unknown state", () => {
    const sn2 = exampleReaction("sn2-hydroxide-bromomethane.json");
    expect(mappedSmilesOf(sn2, "reactants")).toBe("[OH-:1].[CH3:2][Br:3].[Na+:4]");
    expect(mappedSmilesOf(sn2, "elsewhere")).toBe("");
  });
});

describe("patternArrowsOn", () => {
  it("draws the exact arrows of a pattern and leaves out loosened parts", () => {
    const sn2 = exampleReaction("sn2-hydroxide-bromomethane.json");
    const { drawing } = draftDrawing(sn2, "reactants");
    expect(patternArrowsOn(drawing, "lp O1 -> σ O1-C2; σ C2-Br3 -> lp Br3")).toHaveLength(2);
    expect(patternArrowsOn(drawing, "lp O1 -> Br3; lp @nucleophile -> C2")).toHaveLength(0);
  });
});
