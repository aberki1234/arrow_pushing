/**
 * The way every arrow of a step turns on screen, clockwise or anticlockwise (issue #34): of the
 * two, the one whose arrows clash least (crossing, running alongside each other, a head on
 * another arrow, crossing bonds), each arrow turned from the way it would turn alone costing a
 * little, so a step whose arrows do not clash keeps their shapes. It is worked out from the
 * step's canonical arrows, once: the learner's arrows then turn that way as they are drawn, and
 * an arrow already drawn never moves when the next is added. Curls of a bond onto its own atom
 * keep their shape and are left out.
 */
import type { CurvedArrow } from "../../../core/arrowNotation/curvedArrowNotation.js";
import {
  type ArrowTurn,
  type DrawnCurvedArrow,
  drawCurvedArrow,
  pointsAlong,
  turnOf,
} from "./curvedArrowGeometry.js";
import type { StateDrawing } from "./stateDrawing.js";
import { type Point, distanceBetween } from "../shared/planeGeometry.js";

const TURNS: readonly ArrowTurn[] = ["clockwise", "anticlockwise"];
/** Points along each arrow for the clash checks. */
const SAMPLE_COUNT = 24;
/** Two arrows run alongside each other when this share of one lies this close to the other. */
const ALONGSIDE_SHARE = 0.25;
const ALONGSIDE_PIXELS = 10;
/** An arrowhead sits on another arrow when its end is this close to that arrow's body. */
const HEAD_ON_ARROW_PIXELS = 9;
/** Arrows meeting at an end (a chain, or two arrows into one place) meet there by design. */
const SHARED_END_PIXELS = 8;
const CROSSING_COST = 3;
const ALONGSIDE_COST = 4;
const HEAD_ON_ARROW_COST = 3;
const BOND_CROSSING_COST = 0.5;
const TURNED_ARROW_COST = 0.6;

interface Segment {
  readonly start: Point;
  readonly end: Point;
}

interface SampledArrow {
  readonly drawn: DrawnCurvedArrow;
  readonly points: readonly Point[];
}

function isCurlOntoOwnAtom(curvedArrow: CurvedArrow): boolean {
  const { source, destination } = curvedArrow;
  const [atom] = destination.atoms;
  return (
    (source.locusKind === "sigmaBond" || source.locusKind === "piBond") &&
    (destination.locusKind === "lonePair" || destination.locusKind === "unpairedElectron") &&
    source.atoms.some((sourceAtom) => sourceAtom.mapNumber === atom.mapNumber)
  );
}

/** Where segments `first` and `second` cross; null when they do not. */
function crossingOf(first: Segment, second: Segment): Point | null {
  const across = { x: first.end.x - first.start.x, y: first.end.y - first.start.y };
  const along = { x: second.end.x - second.start.x, y: second.end.y - second.start.y };
  const denominator = across.x * along.y - across.y * along.x;
  if (Math.abs(denominator) < 1e-12) {
    return null;
  }
  const offset = { x: second.start.x - first.start.x, y: second.start.y - first.start.y };
  const onFirst = (offset.x * along.y - offset.y * along.x) / denominator;
  const onSecond = (offset.x * across.y - offset.y * across.x) / denominator;
  if (onFirst < 0 || onFirst > 1 || onSecond < 0 || onSecond > 1) {
    return null;
  }
  return { x: first.start.x + onFirst * across.x, y: first.start.y + onFirst * across.y };
}

function segmentsOf(points: readonly Point[]): Segment[] {
  return points.slice(1).map((end, index) => ({ start: points[index] ?? end, end }));
}

/** How far `point` is from the polyline through `points`. */
function distanceToPolyline(point: Point, points: readonly Point[]): number {
  return segmentsOf(points).reduce((nearest, { start, end }) => {
    const length = distanceBetween(start, end);
    const fraction =
      length === 0
        ? 0
        : Math.max(
            0,
            Math.min(
              1,
              ((point.x - start.x) * (end.x - start.x) + (point.y - start.y) * (end.y - start.y)) /
                (length * length),
            ),
          );
    const foot = {
      x: start.x + fraction * (end.x - start.x),
      y: start.y + fraction * (end.y - start.y),
    };
    return Math.min(nearest, distanceBetween(point, foot));
  }, Number.POSITIVE_INFINITY);
}

function endsOf(arrow: SampledArrow): Point[] {
  return [arrow.drawn.start, arrow.drawn.end];
}

/** The two arrows cross somewhere other than where they meet end to end. */
function crosses(first: SampledArrow, second: SampledArrow): boolean {
  const ends = [...endsOf(first), ...endsOf(second)];
  const secondSegments = segmentsOf(second.points);
  return segmentsOf(first.points).some((segment) =>
    secondSegments.some((other) => {
      const crossing = crossingOf(segment, other);
      return (
        crossing !== null &&
        ends.every((end) => distanceBetween(end, crossing) >= SHARED_END_PIXELS)
      );
    }),
  );
}

function runAlongside(first: SampledArrow, second: SampledArrow): boolean {
  const shareNear = (points: readonly Point[], other: readonly Point[]): number =>
    points.filter((point) => distanceToPolyline(point, other) < ALONGSIDE_PIXELS).length /
    points.length;
  return (
    Math.max(shareNear(first.points, second.points), shareNear(second.points, first.points)) >=
    ALONGSIDE_SHARE
  );
}

function headOnOther(first: SampledArrow, second: SampledArrow): boolean {
  if (distanceBetween(first.drawn.end, second.drawn.end) < SHARED_END_PIXELS) {
    return false;
  }
  return (
    distanceToPolyline(first.drawn.end, second.points) < HEAD_ON_ARROW_PIXELS ||
    distanceToPolyline(second.drawn.end, first.points) < HEAD_ON_ARROW_PIXELS
  );
}

function pairCost(first: SampledArrow, second: SampledArrow): number {
  return (
    (crosses(first, second) ? CROSSING_COST : 0) +
    (runAlongside(first, second) ? ALONGSIDE_COST : 0) +
    (headOnOther(first, second) ? HEAD_ON_ARROW_COST : 0)
  );
}

/** How many of the drawing's bonds the arrow's body crosses. */
function bondsCrossed(drawing: StateDrawing, arrow: SampledArrow): number {
  const body = segmentsOf(arrow.points);
  return drawing.bonds.filter((bond) =>
    bond.bondLines.lines
      .slice(0, 1)
      .some((line) => body.some((segment) => crossingOf(segment, line) !== null)),
  ).length;
}

function costOf(drawing: StateDrawing, arrows: readonly SampledArrow[], turned: number): number {
  let cost = TURNED_ARROW_COST * turned;
  arrows.forEach((arrow, index) => {
    cost += BOND_CROSSING_COST * bondsCrossed(drawing, arrow);
    for (const other of arrows.slice(index + 1)) {
      cost += pairCost(arrow, other);
    }
  });
  return cost;
}

/**
 * The way the step's arrows turn, for drawCurvedArrow; undefined when the step has no arrow
 * that can turn (none, or only curls onto their own atoms), which draws each as it would alone.
 */
export function stepArrowTurn(
  drawing: StateDrawing,
  canonicalArrows: readonly CurvedArrow[],
): ArrowTurn | undefined {
  const turning = canonicalArrows.filter((curvedArrow) => !isCurlOntoOwnAtom(curvedArrow));
  if (turning.length === 0) {
    return undefined;
  }
  const alone = turning.map((curvedArrow) => turnOf(drawCurvedArrow(drawing, curvedArrow)));
  const scored = TURNS.map((turn) => {
    const sampled = canonicalArrows.map((curvedArrow): SampledArrow => {
      const drawn = drawCurvedArrow(drawing, curvedArrow, turn);
      return { drawn, points: pointsAlong(drawn, SAMPLE_COUNT) };
    });
    const turned = alone.filter((aloneTurn) => aloneTurn !== turn).length;
    return { turn, cost: costOf(drawing, sampled, turned) };
  });
  const [first, second] = scored;
  return second !== undefined && first !== undefined && second.cost < first.cost
    ? second.turn
    : first?.turn;
}
