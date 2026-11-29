/**
 * Where a curved arrow is drawn: from its source locus to its destination locus, as a quadratic
 * Bézier bent away from the centre of the molecule (decided 2026-11-25).
 *
 * Anchors
 *   lp X (source)        the lone pair of X that faces the other end
 *   rad X (source)       X's unpaired-electron dot
 *   σ / π bond (source)  the bond's midpoint
 *   π X-Y (destination)  the existing bond's midpoint
 *   σ X-Y (destination)  a new bond: near the atom being bonded to (the one not in the source)
 *                        for a pair arrow, on the line from that atom to the arrow's bend point,
 *                        so the head points at the atom's centre (issue #34); the midpoint of X
 *                        and Y for a fish-hook, so that the two fish-hooks forming one bond meet
 *                        in the middle
 *   lp / rad X (dest.)   just outside X, in its widest free gap between bonds, electron dots,
 *                        its implicit-hydrogen text and its charge (issue #34); from a bond of X
 *                        (σ / π X-Y -> lp X), in the wider free gap beside that bond, so the
 *                        arrow curls round onto X
 *   Every end at an atom stops 13 px from its centre, or further for a wide symbol (Cl, Br).
 *
 * An arrow from a bond onto one of its own atoms bends out along the line from the atom through
 * its end, so its head points at the atom; every other arrow bends away from the centre of the
 * molecule, unless it is asked to turn a given way (clockwise or anticlockwise on screen: every
 * arrow of a step turns the same way, stepArrowTurn.ts), when it bends to the side that turns it
 * so and starts from the lone pair facing that bend.
 */
import type {
  CurvedArrow,
  ElectronLocus,
} from "../../../core/arrowNotation/curvedArrowNotation.js";
import { widestGapAngle } from "./electronDotPlacement.js";
import {
  CHARGE_DIRECTION,
  HYDROGEN_SIDE_TO_ANGLE,
  LABEL_CHARACTER_WIDTH,
} from "./labelPlacement.js";
import {
  type Point,
  angleFrom,
  distanceBetween,
  pointAtAngle,
  pointBetween,
} from "../shared/planeGeometry.js";
import { type StateDrawing, drawnAtomOf } from "./stateDrawing.js";

/** How far the middle of an arrow bends out, as a fraction of its length, and at least this. */
export const ARROW_BEND_FRACTION = 0.4;
export const MINIMUM_ARROW_BEND_PIXELS = 22;
/** How far an arrow stops short of an atom it points at: at least this from its centre… */
export const ARROW_END_CLEARANCE_PIXELS = 13;
/** …and at least this outside its element symbol (a wide one such as Cl or Br). */
export const ARROW_END_GAP_PIXELS = 7;
/** Half the height of an element symbol at the 19 px label font. */
const SYMBOL_HALF_HEIGHT_PIXELS = 7;
/** How much further out than its start an arrow from a bond onto its own atom bends. */
export const CURL_OUTREACH_PIXELS = 10;
/** The narrowest gap beside a bond that takes the end of an arrow from that bond. */
const NARROWEST_GAP_BESIDE_BOND = Math.PI / 3;
const FULL_TURN = 2 * Math.PI;
/**
 * How far back along the head's direction the path's last control point sits, at least: the
 * stroke then runs nearly straight into the head (which is about 11 px long), so the head lies
 * along the stroke instead of bent off it (issue #34; at most 20° of turn under the head on the
 * published reactions, against 47% of arrows turning more than that with a plain quadratic).
 */
export const STRAIGHT_RUN_PIXELS = 28;

/** Which way an arrow turns on screen as it runs from its start to its end. */
export type ArrowTurn = "clockwise" | "anticlockwise";

export interface DrawnCurvedArrow {
  readonly start: Point;
  /** The point the arrow bends towards (the control point of the equivalent quadratic). */
  readonly control: Point;
  readonly end: Point;
  /**
   * SVG path data, "M x y C c1x c1y c2x c2y ex ey": the quadratic through `control` raised to a
   * cubic, its second control point at least STRAIGHT_RUN_PIXELS back along the end's direction.
   */
  readonly pathData: string;
  readonly electronsMoved: 1 | 2;
}

function bondMidpoint(drawing: StateDrawing, first: number, second: number): Point {
  const bond = drawing.bonds.find(
    (candidate) =>
      (candidate.mapNumbers[0] === first && candidate.mapNumbers[1] === second) ||
      (candidate.mapNumbers[0] === second && candidate.mapNumbers[1] === first),
  );
  return (
    bond?.bondLines.midpoint ??
    pointBetween(drawnAtomOf(drawing, first).point, drawnAtomOf(drawing, second).point, 0.5)
  );
}

function locusMapNumbers(locus: ElectronLocus): number[] {
  return locus.atoms.map((atom) => atom.mapNumber);
}

/** The directions the atom's label text takes: its implicit hydrogens and its charge. */
function labelTextAngles(drawing: StateDrawing, mapNumber: number): number[] {
  const { labelText } = drawnAtomOf(drawing, mapNumber);
  return [
    ...(labelText.hydrogenText === "" ? [] : [HYDROGEN_SIDE_TO_ANGLE[labelText.hydrogenSide]]),
    ...(labelText.chargeText === "" ? [] : [CHARGE_DIRECTION]),
  ];
}

/** The point beside atom `mapNumber` in direction `angle` where an arrow pointing at it ends. */
function endBeside(drawing: StateDrawing, mapNumber: number, angle: number): Point {
  const { point, labelText } = drawnAtomOf(drawing, mapNumber);
  const halfWidth = (labelText.element.length * LABEL_CHARACTER_WIDTH) / 2;
  // How far the symbol's box reaches from its centre in this direction.
  const symbolReach = Math.min(
    halfWidth / Math.max(Math.abs(Math.cos(angle)), 1e-9),
    SYMBOL_HALF_HEIGHT_PIXELS / Math.max(Math.abs(Math.sin(angle)), 1e-9),
  );
  return pointAtAngle(
    point,
    angle,
    Math.max(ARROW_END_CLEARANCE_PIXELS, symbolReach + ARROW_END_GAP_PIXELS),
  );
}

/** The directions taken round atom `mapNumber`: its bonds, electron dots and label text. */
function occupiedAngles(drawing: StateDrawing, mapNumber: number): number[] {
  const point = drawnAtomOf(drawing, mapNumber).point;
  return [
    ...drawing.bonds
      .filter((bond) => bond.mapNumbers.includes(mapNumber))
      .map((bond) => {
        const other = bond.mapNumbers[0] === mapNumber ? bond.mapNumbers[1] : bond.mapNumbers[0];
        return angleFrom(point, drawnAtomOf(drawing, other).point);
      }),
    ...drawing.electronDots.filter((dot) => dot.mapNumber === mapNumber).map((dot) => dot.angle),
    ...labelTextAngles(drawing, mapNumber),
  ];
}

/** The angle turned from `from` to `to` in the positive direction, in (0, 2π]. */
function turnBetween(from: number, to: number): number {
  const turn = (((to - from) % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return turn < 1e-9 ? FULL_TURN : turn;
}

/**
 * The middle of the wider free gap beside the bond from `mapNumber` to `partner`, at most a right
 * angle from the bond; null when neither side has room for an arrowhead.
 */
function gapBesideBondAngle(
  drawing: StateDrawing,
  mapNumber: number,
  partner: number,
): number | null {
  const point = drawnAtomOf(drawing, mapNumber).point;
  const bondAngle = angleFrom(point, drawnAtomOf(drawing, partner).point);
  const others = occupiedAngles(drawing, mapNumber).filter(
    (angle) => turnBetween(bondAngle, angle) < FULL_TURN,
  );
  const ahead = Math.min(FULL_TURN, ...others.map((angle) => turnBetween(bondAngle, angle)));
  const behind = Math.min(FULL_TURN, ...others.map((angle) => turnBetween(angle, bondAngle)));
  // At most a right angle round from the bond: a curl round the far side would cross the atom.
  const sides = [
    { width: ahead, angle: bondAngle + Math.min(ahead / 2, Math.PI / 2) },
    { width: behind, angle: bondAngle - Math.min(behind / 2, Math.PI / 2) },
  ].filter((side) => side.width >= NARROWEST_GAP_BESIDE_BOND);
  // Of the sides with room, the wider.
  return (
    sides.reduce<{ width: number; angle: number } | null>(
      (best, side) => (best === null || side.width > best.width ? side : best),
      null,
    )?.angle ?? null
  );
}

/** For an arrow from a bond onto one of its own atoms (σ X-Y -> lp X): X and Y; otherwise null. */
function bondBreakingOnto(curvedArrow: CurvedArrow): { atom: number; partner: number } | null {
  const { source, destination } = curvedArrow;
  const fromBond = source.locusKind === "sigmaBond" || source.locusKind === "piBond";
  const ontoAtom =
    destination.locusKind === "lonePair" || destination.locusKind === "unpairedElectron";
  const [atom] = locusMapNumbers(destination);
  const partner = locusMapNumbers(source).find((mapNumber) => mapNumber !== atom);
  if (!fromBond || !ontoAtom || atom === undefined || partner === undefined) {
    return null;
  }
  return locusMapNumbers(source).includes(atom) ? { atom, partner } : null;
}

/** Just outside atom `mapNumber`, in its widest gap between bonds, electron dots and label text. */
function freeSpotBeside(drawing: StateDrawing, mapNumber: number): Point {
  return endBeside(drawing, mapNumber, widestGapAngle(occupiedAngles(drawing, mapNumber)));
}

/** Where an arrow ending on a lone pair or unpaired electron of atom `mapNumber` ends. */
function freeSpotFor(drawing: StateDrawing, curvedArrow: CurvedArrow, mapNumber: number): Point {
  const breaking = bondBreakingOnto(curvedArrow);
  const besideBond =
    breaking === null ? null : gapBesideBondAngle(drawing, breaking.atom, breaking.partner);
  return besideBond === null
    ? freeSpotBeside(drawing, mapNumber)
    : endBeside(drawing, mapNumber, besideBond);
}

function destinationAnchor(drawing: StateDrawing, curvedArrow: CurvedArrow): Point {
  const { destination, electronsMoved } = curvedArrow;
  const [first, second] = locusMapNumbers(destination);
  if (
    destination.locusKind === "lonePair" ||
    destination.locusKind === "unpairedElectron" ||
    second === undefined ||
    first === undefined
  ) {
    return freeSpotFor(drawing, curvedArrow, first ?? 0);
  }
  if (destination.locusKind === "piBond") {
    return bondMidpoint(drawing, first, second);
  }
  const firstPoint = drawnAtomOf(drawing, first).point;
  const secondPoint = drawnAtomOf(drawing, second).point;
  if (electronsMoved === 1) {
    return pointBetween(firstPoint, secondPoint, 0.5);
  }
  const attacked = attackedAtomOf(curvedArrow) ?? second;
  const [attackedPoint, partnerPoint] =
    attacked === first ? [firstPoint, secondPoint] : [secondPoint, firstPoint];
  return endBeside(drawing, attacked, angleFrom(attackedPoint, partnerPoint));
}

/** The atom a pair arrow forming a new σ bond attacks (the one not in its source); else null. */
function attackedAtomOf(curvedArrow: CurvedArrow): number | null {
  const { destination, source, electronsMoved } = curvedArrow;
  const [first, second] = locusMapNumbers(destination);
  if (
    destination.locusKind !== "sigmaBond" ||
    electronsMoved !== 2 ||
    first === undefined ||
    second === undefined
  ) {
    return null;
  }
  const attackedIsFirst =
    !locusMapNumbers(source).includes(first) && locusMapNumbers(source).includes(second);
  return attackedIsFirst ? first : second;
}

/** The centre of atom `mapNumber`'s dot of `dotKind` that faces `towards` most directly. */
function facingDotCenter(
  drawing: StateDrawing,
  mapNumber: number,
  dotKind: string,
  towards: Point,
): Point | undefined {
  const direction = angleFrom(drawnAtomOf(drawing, mapNumber).point, towards);
  let best: { center: Point; facing: number } | undefined;
  for (const dot of drawing.electronDots) {
    if (dot.mapNumber === mapNumber && dot.dotKind === dotKind) {
      const facing = Math.cos(dot.angle - direction);
      if (best === undefined || facing > best.facing) {
        best = { center: dot.center, facing };
      }
    }
  }
  return best?.center;
}

function sourceAnchor(drawing: StateDrawing, curvedArrow: CurvedArrow, towards: Point): Point {
  const { source } = curvedArrow;
  const [first = 0, second = 0] = locusMapNumbers(source);
  if (source.locusKind === "sigmaBond" || source.locusKind === "piBond") {
    return bondMidpoint(drawing, first, second);
  }
  return (
    facingDotCenter(drawing, first, source.locusKind, towards) ?? drawnAtomOf(drawing, first).point
  );
}

function formatted(value: number): string {
  return value.toFixed(1);
}

/**
 * The control point of an arrow from a bond onto atom `atom`: out along the line from the atom
 * through the end, a little further out than the start, so the arrow curls round and its head
 * points at the atom.
 */
function curlControl(drawing: StateDrawing, atom: number, start: Point, end: Point): Point {
  const atomPoint = drawnAtomOf(drawing, atom).point;
  return pointAtAngle(
    atomPoint,
    angleFrom(atomPoint, end),
    distanceBetween(atomPoint, start) + CURL_OUTREACH_PIXELS,
  );
}

/** The control point bending the arrow from `start` to `end` to the side `sign` of its chord. */
function bentControl(start: Point, end: Point, sign: 1 | -1): Point {
  const length = distanceBetween(start, end);
  const middle = pointBetween(start, end, 0.5);
  const bend = Math.max(MINIMUM_ARROW_BEND_PIXELS, ARROW_BEND_FRACTION * length);
  // The unit normal to start→end; straight up when the two ends coincide.
  const normal =
    length > 0 ? { x: (start.y - end.y) / length, y: (end.x - start.x) / length } : { x: 0, y: -1 };
  return { x: middle.x + normal.x * bend * sign, y: middle.y + normal.y * bend * sign };
}

/** The control point bending the arrow from `start` to `end` away from the drawing's centre. */
function outwardControl(drawing: StateDrawing, start: Point, end: Point): Point {
  const towardCentre = bentControl(start, end, 1);
  const middle = pointBetween(start, end, 0.5);
  const centroidSide =
    (drawing.centroid.x - middle.x) * (towardCentre.x - middle.x) +
    (drawing.centroid.y - middle.y) * (towardCentre.y - middle.y);
  return centroidSide > 0 ? bentControl(start, end, -1) : towardCentre;
}

/** The control point bending the arrow from `start` to `end` so that it turns `turn`. */
function turningControl(start: Point, end: Point, turn: ArrowTurn): Point {
  const control = bentControl(start, end, 1);
  return turnOf({ start, control, end }) === turn ? control : bentControl(start, end, -1);
}

/** Which way an arrow through `start`, `control` and `end` turns on screen (y down). */
export function turnOf(arrow: {
  readonly start: Point;
  readonly control: Point;
  readonly end: Point;
}): ArrowTurn {
  const { start, control, end } = arrow;
  const cross =
    (control.x - start.x) * (end.y - control.y) - (control.y - start.y) * (end.x - control.x);
  return cross > 0 ? "clockwise" : "anticlockwise";
}

/** The start and control point of an arrow that is not a curl onto its own atom. */
function startAndControl(
  drawing: StateDrawing,
  curvedArrow: CurvedArrow,
  end: Point,
  turn: ArrowTurn | undefined,
): [Point, Point] {
  const start = sourceAnchor(drawing, curvedArrow, end);
  const outward = outwardControl(drawing, start, end);
  if (turn === undefined || turnOf({ start, control: outward, end }) === turn) {
    return [start, outward];
  }
  // Turned the other way: start again from the lone pair facing the new bend.
  const restart = sourceAnchor(drawing, curvedArrow, turningControl(start, end, turn));
  return [restart, turningControl(restart, end, turn)];
}

/**
 * The cubic's two inner control points for the quadratic start–control–end: the first as the
 * quadratic has it (two thirds of the way to `control`), the second on the line from `end` to
 * `control`, at least STRAIGHT_RUN_PIXELS from the end so the last stretch runs straight.
 */
function cubicControls(start: Point, control: Point, end: Point): [Point, Point] {
  const firstControl = pointBetween(start, control, 2 / 3);
  const backFromEnd = distanceBetween(end, control);
  if (backFromEnd === 0) {
    return [firstControl, end];
  }
  const reach = Math.max((2 / 3) * backFromEnd, STRAIGHT_RUN_PIXELS);
  return [firstControl, pointAtAngle(end, angleFrom(end, control), reach)];
}

/** `count` + 1 points spaced evenly in the curve's parameter from its start to its end. */
export function pointsAlong(drawn: DrawnCurvedArrow, count: number): Point[] {
  const { start, control, end } = drawn;
  const [firstControl, secondControl] = cubicControls(start, control, end);
  return Array.from({ length: count + 1 }, (unusedEntry, index) => {
    const fraction = index / count;
    const rest = 1 - fraction;
    const [startWeight, firstWeight, secondWeight, endWeight] = [
      rest * rest * rest,
      3 * rest * rest * fraction,
      3 * rest * fraction * fraction,
      fraction * fraction * fraction,
    ];
    return {
      x:
        startWeight * start.x +
        firstWeight * firstControl.x +
        secondWeight * secondControl.x +
        endWeight * end.x,
      y:
        startWeight * start.y +
        firstWeight * firstControl.y +
        secondWeight * secondControl.y +
        endWeight * end.y,
    };
  });
}

/**
 * The arrow's curve on the drawing. `turn`, when given, is the way every arrow of the step turns;
 * a curl onto its own atom keeps its shape whatever it is.
 */
export function drawCurvedArrow(
  drawing: StateDrawing,
  curvedArrow: CurvedArrow,
  turn?: ArrowTurn,
): DrawnCurvedArrow {
  const anchor = destinationAnchor(drawing, curvedArrow);
  const breaking = bondBreakingOnto(curvedArrow);
  const [start, control] =
    breaking === null
      ? startAndControl(drawing, curvedArrow, anchor, turn)
      : [
          sourceAnchor(drawing, curvedArrow, anchor),
          curlControl(drawing, breaking.atom, sourceAnchor(drawing, curvedArrow, anchor), anchor),
        ];
  const attacked = attackedAtomOf(curvedArrow);
  // An arrow forming a bond ends on the line from the atom it attacks to its bend point, so it
  // arrives pointing at the atom's centre (as a curl does).
  const end =
    attacked === null
      ? anchor
      : endBeside(drawing, attacked, angleFrom(drawnAtomOf(drawing, attacked).point, control));
  const [firstControl, secondControl] = cubicControls(start, control, end);
  const pathData =
    `M ${formatted(start.x)} ${formatted(start.y)} ` +
    `C ${formatted(firstControl.x)} ${formatted(firstControl.y)} ` +
    `${formatted(secondControl.x)} ${formatted(secondControl.y)} ` +
    `${formatted(end.x)} ${formatted(end.y)}`;
  return { start, control, end, pathData, electronsMoved: curvedArrow.electronsMoved };
}
