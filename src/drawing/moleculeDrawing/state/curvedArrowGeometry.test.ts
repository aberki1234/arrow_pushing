/** Tests for curvedArrowGeometry.ts on the SN2 and radical bromination example states. */
import { expect, test } from "vitest";
import { parseCurvedArrow } from "../../../core/arrowNotation/curvedArrowNotation.js";
import { stateGraphFromMappedSmiles } from "../../../core/stateGraphs/mappedSmilesReading.js";
import { ARROW_END_CLEARANCE_PIXELS, drawCurvedArrow, turnOf } from "./curvedArrowGeometry.js";
import { type Point, angleFrom, distanceBetween, pointBetween } from "../shared/planeGeometry.js";
import { type StateDrawing, drawState, drawnAtomOf } from "./stateDrawing.js";
import {
  CHARGE_DIRECTION,
  HYDROGEN_SIDE_TO_ANGLE,
  LABEL_CHARACTER_WIDTH,
} from "./labelPlacement.js";

const SN2_DRAWING = drawState(
  stateGraphFromMappedSmiles("[OH-:1].[CH3:2][Br:3]"),
  { mapNumberToCoordinates: { "1": [-1.5, 0], "2": [0, 0], "3": [1.5, 0] } },
  40,
);
// Hydronium as in issue #34: O4 bonded to H3, with "H₂" written on its left and "+" at its
// upper right.
const HYDRONIUM_DRAWING = drawState(
  stateGraphFromMappedSmiles("[OH-:1].[H:3][OH2+:4]"),
  { mapNumberToCoordinates: { "1": [-3, -0.5], "3": [1.3, 0.75], "4": [0, 0] } },
  40,
);
// Water beside the alkoxide it protonates (acetaldehyde-hydrate): H6 up and to the right of O5,
// "H" written on O5's left.
const WATER_DRAWING = drawState(
  stateGraphFromMappedSmiles("[H:6][OH:5]"),
  { mapNumberToCoordinates: { "5": [0, 0], "6": [1.3, 0.75] } },
  40,
);
// Hydrogen chloride: Cl written with two letters.
const HYDROGEN_CHLORIDE_DRAWING = drawState(
  stateGraphFromMappedSmiles("[H:2][Cl:3]"),
  { mapNumberToCoordinates: { "2": [1.3, 0.75], "3": [0, 0] } },
  40,
);
const RADICAL_DRAWING = drawState(
  stateGraphFromMappedSmiles("[Br:1].[H:2][CH3:3]"),
  { mapNumberToCoordinates: { "1": [-1.5, 0], "2": [0, 0], "3": [1.5, 0] } },
  40,
);

/** How long the drawn arrowhead is behind the path's end (5.5 strokes of 2.6, refX 8 of 10). */
const HEAD_LENGTH_PIXELS = 11.4;
/** The most the path may turn under the head: beyond it the head looks bent off the stroke. */
const MOST_TURN_UNDER_HEAD_DEGREES = 20;
const SAMPLE_COUNT = 400;

function pathNumbers(pathData: string): number[] {
  return pathData.replace(/[MC]/g, " ").trim().split(/\s+/).map(Number);
}

type CubicPoints = readonly [Point, Point, Point, Point];

function cubicPointsOf(pathData: string): CubicPoints {
  const [x0 = 0, y0 = 0, x1 = 0, y1 = 0, x2 = 0, y2 = 0, x3 = 0, y3 = 0] = pathNumbers(pathData);
  return [
    { x: x0, y: y0 },
    { x: x1, y: y1 },
    { x: x2, y: y2 },
    { x: x3, y: y3 },
  ];
}

/** The point at `fraction` along the cubic Bézier with these control points. */
function cubicAt([first, second, third, fourth]: CubicPoints, fraction: number): Point {
  const rest = 1 - fraction;
  const weights = [
    rest * rest * rest,
    3 * rest * rest * fraction,
    3 * rest * fraction * fraction,
    fraction * fraction * fraction,
  ] as const;
  return {
    x: weights[0] * first.x + weights[1] * second.x + weights[2] * third.x + weights[3] * fourth.x,
    y: weights[0] * first.y + weights[1] * second.y + weights[2] * third.y + weights[3] * fourth.y,
  };
}

/** How far the path's direction turns, in degrees, over the last head length of its arc. */
function turnOverHeadDegrees(pathData: string): number {
  const points = cubicPointsOf(pathData);
  const at = (step: number): Point => cubicAt(points, step / SAMPLE_COUNT);
  const directionAt = (step: number): number => angleFrom(at(step - 1), at(step));
  let step = SAMPLE_COUNT;
  let arc = 0;
  while (step > 1 && arc < HEAD_LENGTH_PIXELS) {
    arc += distanceBetween(at(step - 1), at(step));
    step -= 1;
  }
  const turn = directionAt(SAMPLE_COUNT) - directionAt(step);
  return (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) * 180) / Math.PI;
}

function pointOf(drawing: StateDrawing, mapNumber: number): Point {
  return drawnAtomOf(drawing, mapNumber).point;
}

/** Which side of the line start→end a point is on: the sign of the cross product. */
function sideOf(start: Point, end: Point, point: Point): number {
  return Math.sign(
    (end.x - start.x) * (point.y - start.y) - (end.y - start.y) * (point.x - start.x),
  );
}

test("a lone pair source starts at the lone pair facing the other end", () => {
  const drawn = drawCurvedArrow(SN2_DRAWING, parseCurvedArrow("lp O1 -> σ O1-C2"));
  const facingDot = SN2_DRAWING.electronDots
    .filter((dot) => dot.mapNumber === 1)
    .reduce((best, dot) =>
      Math.abs(Math.cos(dot.angle) - 1) < Math.abs(Math.cos(best.angle) - 1) ? dot : best,
    );
  expect(drawn.start).toEqual(facingDot.center);
});

test("a pair arrow to a new bond ends just short of the atom attacked", () => {
  const drawn = drawCurvedArrow(SN2_DRAWING, parseCurvedArrow("lp O1 -> σ O1-C2"));
  expect(distanceBetween(drawn.end, pointOf(SN2_DRAWING, 2))).toBeCloseTo(
    ARROW_END_CLEARANCE_PIXELS,
  );
  expect(drawn.electronsMoved).toBe(2);
});

test("a bond source starts at the bond's midpoint; lp destination ends outside the atom", () => {
  const drawn = drawCurvedArrow(SN2_DRAWING, parseCurvedArrow("σ C2-Br3 -> lp Br3"));
  expect(drawn.start).toEqual(pointBetween(pointOf(SN2_DRAWING, 2), pointOf(SN2_DRAWING, 3), 0.5));
  expect(distanceBetween(drawn.end, pointOf(SN2_DRAWING, 3))).toBeGreaterThanOrEqual(
    ARROW_END_CLEARANCE_PIXELS,
  );
});

test("a lone pair destination ends clear of its atom's hydrogen text and charge (#34)", () => {
  const drawn = drawCurvedArrow(HYDRONIUM_DRAWING, parseCurvedArrow("σ H3-O4 -> lp O4"));
  const oxygen = drawnAtomOf(HYDRONIUM_DRAWING, 4);
  const endAngle = angleFrom(oxygen.point, drawn.end);
  const angleApart = (one: number, other: number): number =>
    Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));
  expect(oxygen.labelText.hydrogenSide).toBe("left");
  expect(angleApart(endAngle, HYDROGEN_SIDE_TO_ANGLE.left)).toBeGreaterThan(Math.PI / 4);
  expect(angleApart(endAngle, CHARGE_DIRECTION)).toBeGreaterThan(Math.PI / 4);
});

test("a bond breaking onto its own atom ends beside the bond, its head pointing at it", () => {
  const drawn = drawCurvedArrow(WATER_DRAWING, parseCurvedArrow("σ O5-H6 -> lp O5"));
  const oxygen = pointOf(WATER_DRAWING, 5);
  const angleApart = (one: number, other: number): number =>
    Math.abs(Math.atan2(Math.sin(one - other), Math.cos(one - other)));
  const bondAngle = angleFrom(oxygen, pointOf(WATER_DRAWING, 6));
  expect(angleApart(angleFrom(oxygen, drawn.end), bondAngle)).toBeLessThan(Math.PI / 2);
  expect(
    angleApart(angleFrom(drawn.control, drawn.end), angleFrom(drawn.end, oxygen)),
  ).toBeLessThan(Math.PI / 9);
});

test("an arrow onto a two-letter symbol stops clear of its text", () => {
  const drawn = drawCurvedArrow(HYDROGEN_CHLORIDE_DRAWING, parseCurvedArrow("σ H2-Cl3 -> lp Cl3"));
  const chlorine = pointOf(HYDROGEN_CHLORIDE_DRAWING, 3);
  // "Cl" is two characters wide and about 14 px tall at the 19 px label font.
  const horizontalGap = Math.abs(drawn.end.x - chlorine.x) - LABEL_CHARACTER_WIDTH;
  const verticalGap = Math.abs(drawn.end.y - chlorine.y) - 7;
  expect(Math.max(horizontalGap, verticalGap)).toBeGreaterThan(5);
});

test("fish-hooks forming one bond both end at its middle", () => {
  const middle = pointBetween(pointOf(RADICAL_DRAWING, 1), pointOf(RADICAL_DRAWING, 2), 0.5);
  const fromRadical = drawCurvedArrow(RADICAL_DRAWING, parseCurvedArrow("rad Br1 ~> σ Br1-H2"));
  const fromBond = drawCurvedArrow(RADICAL_DRAWING, parseCurvedArrow("σ H2-C3 ~> σ Br1-H2"));
  expect(fromRadical.end).toEqual(middle);
  expect(fromBond.end).toEqual(middle);
  expect(fromRadical.electronsMoved).toBe(1);
  const radicalDot = RADICAL_DRAWING.electronDots.find((dot) => dot.dotKind === "unpairedElectron");
  expect(fromRadical.start).toEqual(radicalDot?.center);
});

test("any other arrow bends away from the centre of the molecule", () => {
  const drawn = drawCurvedArrow(HYDRONIUM_DRAWING, parseCurvedArrow("lp O1 -> σ O1-H3"));
  expect(sideOf(drawn.start, drawn.end, HYDRONIUM_DRAWING.centroid)).not.toBe(0);
  expect(sideOf(drawn.start, drawn.end, drawn.control)).toBe(
    -sideOf(drawn.start, drawn.end, HYDRONIUM_DRAWING.centroid),
  );
  expect(distanceBetween(drawn.control, pointBetween(drawn.start, drawn.end, 0.5))).toBeGreaterThan(
    10,
  );
});

test("an arrow turned the other way bends to the other side, from the lone pair facing it", () => {
  const notation = parseCurvedArrow("lp O1 -> σ O1-H3");
  const outward = drawCurvedArrow(HYDRONIUM_DRAWING, notation);
  const otherTurn = turnOf(outward) === "clockwise" ? "anticlockwise" : "clockwise";
  const turned = drawCurvedArrow(HYDRONIUM_DRAWING, notation, otherTurn);
  const oxygen = pointOf(HYDRONIUM_DRAWING, 1);
  const facing = (point: Point): number =>
    Math.cos(angleFrom(oxygen, point) - angleFrom(oxygen, turned.control));
  expect(turnOf(turned)).toBe(otherTurn);
  expect(turned.start).not.toEqual(outward.start);
  for (const dot of HYDRONIUM_DRAWING.electronDots.filter((each) => each.mapNumber === 1)) {
    expect(facing(turned.start)).toBeGreaterThanOrEqual(facing(dot.center) - 1e-9);
  }
});

test("an arrow asked to turn the way it already turns is drawn as before", () => {
  const notation = parseCurvedArrow("lp O1 -> σ O1-H3");
  const outward = drawCurvedArrow(HYDRONIUM_DRAWING, notation);
  expect(drawCurvedArrow(HYDRONIUM_DRAWING, notation, turnOf(outward))).toEqual(outward);
});

test("a curl onto its own atom keeps its shape whichever way it is asked to bend", () => {
  const notation = parseCurvedArrow("σ O5-H6 -> lp O5");
  expect(drawCurvedArrow(WATER_DRAWING, notation, "clockwise")).toEqual(
    drawCurvedArrow(WATER_DRAWING, notation, "anticlockwise"),
  );
  expect(drawCurvedArrow(WATER_DRAWING, notation, "clockwise")).toEqual(
    drawCurvedArrow(WATER_DRAWING, notation),
  );
});

test.each([
  ["a proton taken, turning clockwise", HYDRONIUM_DRAWING, "lp O1 -> σ O1-H3", "clockwise", 3],
  [
    "a proton taken, turning anticlockwise",
    HYDRONIUM_DRAWING,
    "lp O1 -> σ O1-H3",
    "anticlockwise",
    3,
  ],
  ["an SN2 attack", SN2_DRAWING, "lp O1 -> σ O1-C2", undefined, 2],
] as const)(
  "an arrow forming a bond arrives pointing at the centre of the atom attacked: %s",
  (unusedName, drawing, notation, turn, attacked) => {
    const drawn = drawCurvedArrow(drawing, parseCurvedArrow(notation), turn);
    const [, , , , secondX = 0, secondY = 0] = pathNumbers(drawn.pathData);
    const headDirection = angleFrom({ x: secondX, y: secondY }, drawn.end);
    const towardCentre = angleFrom(drawn.end, pointOf(drawing, attacked));
    const apart = Math.atan2(
      Math.sin(headDirection - towardCentre),
      Math.cos(headDirection - towardCentre),
    );
    expect(Math.abs(apart)).toBeLessThan((2 * Math.PI) / 180);
  },
);

test("the path data is one cubic Bézier from start to end", () => {
  const drawn = drawCurvedArrow(SN2_DRAWING, parseCurvedArrow("lp O1 -> σ O1-C2"));
  const numbers = pathNumbers(drawn.pathData);
  expect(drawn.pathData.startsWith("M ")).toBe(true);
  expect(drawn.pathData).toContain(" C ");
  expect(numbers).toHaveLength(8);
  expect(numbers[0]).toBeCloseTo(drawn.start.x, 1);
  expect(numbers[7]).toBeCloseTo(drawn.end.y, 1);
});

test.each([
  ["a curl onto its own atom", WATER_DRAWING, "σ O5-H6 -> lp O5"],
  ["an attack on a new bond", SN2_DRAWING, "lp O1 -> σ O1-C2"],
  ["a bond breaking onto a wide symbol", SN2_DRAWING, "σ C2-Br3 -> lp Br3"],
  ["a proton taken across", HYDRONIUM_DRAWING, "lp O1 -> σ O1-H3"],
])("the stroke runs straight into the head: %s", (unusedName, drawing, notation) => {
  const drawn = drawCurvedArrow(drawing, parseCurvedArrow(notation));
  expect(turnOverHeadDegrees(drawn.pathData)).toBeLessThan(MOST_TURN_UNDER_HEAD_DEGREES);
});
