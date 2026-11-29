/** Tests for stepArrowTurn.ts on the proton transfer of issue #34 and an SN2 step. */
import { expect, test } from "vitest";
import {
  type CurvedArrow,
  parseCurvedArrow,
} from "../../../core/arrowNotation/curvedArrowNotation.js";
import { stateGraphFromMappedSmiles } from "../../../core/stateGraphs/mappedSmilesReading.js";
import { type DrawnCurvedArrow, drawCurvedArrow, pointsAlong } from "./curvedArrowGeometry.js";
import { type Point, distanceBetween } from "../shared/planeGeometry.js";
import { drawState } from "./stateDrawing.js";
import { stepArrowTurn } from "./stepArrowTurn.js";

// hydroxide-and-hydronium as published: OH⁻ takes the proton from H₃O⁺ (Na⁺ and Cl⁻ look on).
const PROTON_TRANSFER_DRAWING = drawState(
  stateGraphFromMappedSmiles("[OH-:1].[Na+:2].[H:3][OH2+:4].[Cl-:5]"),
  {
    mapNumberToCoordinates: {
      "1": [0, 0],
      "2": [0, 2.3],
      "3": [3.57, 1.04],
      "4": [2.27, 0.29],
      "5": [2.22, 2.89],
    },
  },
  37.33,
  { spectatorMapNumbers: [2, 5] },
);
const PROTON_TRANSFER_ARROWS = ["lp O1 -> σ O1-H3", "σ H3-O4 -> lp O4"].map(parseCurvedArrow);

const SN2_DRAWING = drawState(
  stateGraphFromMappedSmiles("[OH-:1].[CH3:2][Br:3]"),
  { mapNumberToCoordinates: { "1": [-1.5, 0.4], "2": [0, 0], "3": [1.5, 0] } },
  40,
);
const SN2_ARROWS = ["lp O1 -> σ O1-C2", "σ C2-Br3 -> lp Br3"].map(parseCurvedArrow);

/** How close two arrows come, leaving out the few pixels round each one's ends. */
function closestApproach(first: DrawnCurvedArrow, second: DrawnCurvedArrow): number {
  const awayFromEnds = (drawn: DrawnCurvedArrow): Point[] =>
    pointsAlong(drawn, 60).filter(
      (point) => distanceBetween(point, drawn.start) > 8 && distanceBetween(point, drawn.end) > 8,
    );
  const secondPoints = awayFromEnds(second);
  return Math.min(
    ...awayFromEnds(first).flatMap((point) =>
      secondPoints.map((other) => distanceBetween(point, other)),
    ),
  );
}

function drawnWith(
  arrows: readonly CurvedArrow[],
  turn: ReturnType<typeof stepArrowTurn>,
): DrawnCurvedArrow[] {
  return arrows.map((curvedArrow) => drawCurvedArrow(PROTON_TRANSFER_DRAWING, curvedArrow, turn));
}

test("the step's arrows turn the way that keeps them apart (issue #34)", () => {
  const [attackAlone, curlAlone] = drawnWith(PROTON_TRANSFER_ARROWS, undefined);
  const turn = stepArrowTurn(PROTON_TRANSFER_DRAWING, PROTON_TRANSFER_ARROWS);
  const [attack, curl] = drawnWith(PROTON_TRANSFER_ARROWS, turn);
  if (attackAlone === undefined || curlAlone === undefined) {
    throw new Error("expected two arrows");
  }
  if (attack === undefined || curl === undefined) {
    throw new Error("expected two arrows");
  }
  expect(closestApproach(attackAlone, curlAlone)).toBeLessThan(6);
  expect(closestApproach(attack, curl)).toBeGreaterThan(10);
});

test("arrows that do not clash turn the way they would alone", () => {
  const turn = stepArrowTurn(SN2_DRAWING, SN2_ARROWS);
  expect(SN2_ARROWS.map((curvedArrow) => drawCurvedArrow(SN2_DRAWING, curvedArrow, turn))).toEqual(
    SN2_ARROWS.map((curvedArrow) => drawCurvedArrow(SN2_DRAWING, curvedArrow)),
  );
});

test("a step with no arrows, or only curls onto their own atoms, has no turn", () => {
  expect(stepArrowTurn(SN2_DRAWING, [])).toBeUndefined();
  expect(stepArrowTurn(SN2_DRAWING, [parseCurvedArrow("σ C2-Br3 -> lp Br3")])).toBeUndefined();
});
