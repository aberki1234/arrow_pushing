/**
 * Where the electrons of a picked source can go, as places on the drawing (point and snap,
 * decided 2026-11-26, build item 10g; which atom forms the bond, issue #23, 2026-11-29;
 * docs/SPEC.md §3). The canvas previews the place nearest the pointer and commits it on a click;
 * a touch tap takes the nearest place.
 *
 * Places
 *   atom, bond   every atom and bond pick target that arrowPicking.ts gives a meaning. A place
 *                has one option (picking it draws that arrow) or, for an atom either end of the
 *                source bond could bond to, one option per forming atom (picking it asks which).
 *   choice       while the learner is asked which atom forms the bond: the forming atoms only,
 *                each with its one new bond and a badge ① ② beside it.
 * A new bond is never a place of its own: it is drawn dashed only in a preview, so the learner
 * sees which two atoms bond.
 * The nearest place is measured to its centre (an atom's point, a bond's midpoint), within
 * NEAREST_PLACE_PIXELS.
 */
import type { CurvedArrow, ElectronLocus } from "../../core/arrowNotation/curvedArrowNotation.js";
import {
  type DrawnCurvedArrow,
  type ArrowTurn,
  drawCurvedArrow,
} from "../../drawing/moleculeDrawing/state/curvedArrowGeometry.js";
import { BOND_LENGTH_PIXELS } from "../../drawing/moleculeDrawing/shared/drawingLayout.js";
import {
  type Point,
  distanceBetween,
  pointBetween,
} from "../../drawing/moleculeDrawing/shared/planeGeometry.js";
import {
  type PickTarget,
  type StateDrawing,
  drawnAtomOf,
} from "../../drawing/moleculeDrawing/state/stateDrawing.js";
import type { StateGraph } from "../../core/stateGraphs/stateGraph.js";
import { CHOICE_BADGE_TEXTS } from "./arrowDescriptions.js";
import {
  type ArrowType,
  type DestinationPick,
  type FormingAtomChoice,
  type FormingAtomOption,
  type TappedPlace,
  destinationDecision,
  electronsMovedBy,
} from "./arrowPicking.js";

/** A pointer further than this from every place points at none. */
export const NEAREST_PLACE_PIXELS = 0.8 * BOND_LENGTH_PIXELS;
/** How much of each end of a dashed new bond is left out, clear of the atom labels. */
const NEW_BOND_LINE_TRIM = 0.22;
/** How far a choice badge sits from its atom's centre, beyond the atom's label. */
const CHOICE_BADGE_DISTANCE_PIXELS = 26;
/** Further still on the side where the label's hydrogens are written (the "H₃" of CH₃). */
const BESIDE_HYDROGEN_TEXT_PIXELS = 14;

export interface NewBondLine {
  readonly start: Point;
  readonly end: Point;
}

/** One arrow a place can finish. */
export interface DestinationOption {
  readonly destination: ElectronLocus;
  /** The arrow this destination would draw, for the ghost preview. */
  readonly preview: DrawnCurvedArrow;
  /** For a new σ bond: its dashed line, trimmed clear of the two atoms' labels. */
  readonly newBondLine: NewBondLine | null;
}

/** The badge (① ②) beside a forming atom while the learner chooses which atom forms the bond. */
export interface ChoiceBadge {
  readonly badgeText: string;
  readonly point: Point;
  /** For screen readers, e.g. "① (C3) forms the bond". */
  readonly accessibleName: string;
}

export interface DestinationTarget {
  /** The atom or bond pick target of the drawing. */
  readonly target: PickTarget;
  /** One option: picking the place draws it. Two: picking it asks which atom forms the bond. */
  readonly options: readonly DestinationOption[];
  /** While choosing which atom forms the bond: this forming atom's badge; otherwise null. */
  readonly choiceBadge: ChoiceBadge | null;
}

export interface PickedSource {
  readonly source: ElectronLocus;
  readonly arrowType: ArrowType;
  readonly drawnArrows: readonly CurvedArrow[];
  /** The forming atom choice the learner is asked, or null. */
  readonly formingAtomChoice: FormingAtomChoice | null;
  /** The way the step's arrows turn (stepArrowTurn.ts); each preview is drawn alone without. */
  readonly arrowTurn?: ArrowTurn | undefined;
}

function placeOf(target: PickTarget): TappedPlace | null {
  const [first = 0, second = 0] = target.mapNumbers;
  if (target.targetKind === "bond") {
    return { placeKind: "bond", mapNumbers: [first, second] };
  }
  return target.targetKind === "atom" ? { placeKind: "atom", mapNumber: first } : null;
}

/** The dashed line of a new σ bond to another atom; null for any other destination. */
function newBondLineOf(drawing: StateDrawing, destination: ElectronLocus): NewBondLine | null {
  const [first, second] = destination.atoms;
  if (destination.locusKind !== "sigmaBond" || second === undefined) {
    return null;
  }
  const start = drawnAtomOf(drawing, first.mapNumber).point;
  const end = drawnAtomOf(drawing, second.mapNumber).point;
  return {
    start: pointBetween(start, end, NEW_BOND_LINE_TRIM),
    end: pointBetween(start, end, 1 - NEW_BOND_LINE_TRIM),
  };
}

function optionOf(
  drawing: StateDrawing,
  picked: PickedSource,
  destination: ElectronLocus,
): DestinationOption {
  const curvedArrow: CurvedArrow = {
    source: picked.source,
    destination,
    electronsMoved: electronsMovedBy(picked.arrowType),
  };
  return {
    destination,
    preview: drawCurvedArrow(drawing, curvedArrow, picked.arrowTurn),
    newBondLine: newBondLineOf(drawing, destination),
  };
}

function optionsOf(
  drawing: StateDrawing,
  picked: PickedSource,
  pick: DestinationPick,
): DestinationOption[] {
  switch (pick.pickOutcome) {
    case "destination":
      return [optionOf(drawing, picked, pick.destination)];
    case "formingAtomChoice":
      return pick.formingAtomChoice.options.map((option) =>
        optionOf(drawing, picked, option.destination),
      );
    case "refused":
      return [];
  }
}

/** The unit vector from `from` towards `to`; zero when they coincide. */
function unitVector(from: Point, to: Point): Point {
  const length = distanceBetween(from, to);
  return length === 0
    ? { x: 0, y: 0 }
    : { x: (to.x - from.x) / length, y: (to.y - from.y) / length };
}

/**
 * A badge beside a forming atom, away from both the source bond's other atom and the atom being
 * bonded to, so it covers neither the source nor the dashed new bond. When those two directions
 * cancel (the three atoms in a line), it goes above the line instead.
 */
function choiceBadgePoint(
  drawing: StateDrawing,
  picked: PickedSource,
  option: FormingAtomOption,
): Point {
  const formingPoint = drawnAtomOf(drawing, option.formingMapNumber).point;
  const others = [
    ...picked.source.atoms.map((atom) => atom.mapNumber),
    ...option.destination.atoms.map((atom) => atom.mapNumber),
  ].filter((mapNumber) => mapNumber !== option.formingMapNumber);
  const away = others.reduce(
    (sum, mapNumber) => {
      const towards = unitVector(formingPoint, drawnAtomOf(drawing, mapNumber).point);
      return { x: sum.x - towards.x, y: sum.y - towards.y };
    },
    { x: 0, y: 0 },
  );
  // Less than this much left after the directions cancel: put the badge above the line.
  const cancelledLength = 0.3;
  const direction =
    Math.hypot(away.x, away.y) < cancelledLength
      ? { x: 0, y: -1 }
      : unitVector({ x: 0, y: 0 }, away);
  const formingAtom = drawnAtomOf(drawing, option.formingMapNumber);
  const hydrogenText = formingAtom.hydrogenTextPoint;
  // Towards the hydrogen text when the badge leaves mostly sideways, on the text's side.
  const besideHydrogens =
    hydrogenText !== null &&
    Math.abs(direction.x) > Math.abs(direction.y) &&
    Math.sign(direction.x) === Math.sign(hydrogenText.x - formingPoint.x);
  const distance =
    CHOICE_BADGE_DISTANCE_PIXELS + (besideHydrogens ? BESIDE_HYDROGEN_TEXT_PIXELS : 0);
  return {
    x: formingPoint.x + distance * direction.x,
    y: formingPoint.y + distance * direction.y,
  };
}

/** The forming atoms of a choice, each with its new bond and badge, in the choice's order. */
function choicePlaces(
  drawing: StateDrawing,
  picked: PickedSource,
  formingAtomChoice: FormingAtomChoice,
): DestinationTarget[] {
  return formingAtomChoice.options.flatMap((option, position) => {
    const target = drawing.pickTargets.find(
      (candidate) =>
        candidate.targetKind === "atom" && candidate.mapNumbers[0] === option.formingMapNumber,
    );
    if (target === undefined) {
      return [];
    }
    const badgeText = CHOICE_BADGE_TEXTS[position] ?? String(position + 1);
    const formingAtom = drawnAtomOf(drawing, option.formingMapNumber);
    const atomName = `${formingAtom.element}${String(option.formingMapNumber)}`;
    return [
      {
        target,
        options: [optionOf(drawing, picked, option.destination)],
        choiceBadge: {
          badgeText,
          point: choiceBadgePoint(drawing, picked, option),
          accessibleName: `${badgeText} (${atomName}) forms the bond`,
        },
      },
    ];
  });
}

/** Every place the picked source's electrons can go on this drawing. */
export function destinationTargets(
  drawing: StateDrawing,
  graph: StateGraph,
  picked: PickedSource,
): DestinationTarget[] {
  if (picked.formingAtomChoice !== null) {
    return choicePlaces(drawing, picked, picked.formingAtomChoice);
  }
  // Decided once for the source: every place below reuses its offered new bonds (issue #1).
  const decision = destinationDecision(graph, picked.source, picked.arrowType, picked.drawnArrows);
  return drawing.pickTargets.flatMap((target) => {
    const place = placeOf(target);
    if (place === null) {
      return [];
    }
    const options = optionsOf(drawing, picked, decision.destinationOf(place));
    return options.length === 0 ? [] : [{ target, options, choiceBadge: null }];
  });
}

/** The place nearest `point` (by its centre), or null if none is within NEAREST_PLACE_PIXELS. */
export function nearestDestinationTarget(
  targets: readonly DestinationTarget[],
  point: Point,
): DestinationTarget | null {
  let nearest: DestinationTarget | null = null;
  let nearestDistance = NEAREST_PLACE_PIXELS;
  for (const candidate of targets) {
    const distance = distanceBetween(candidate.target.center, point);
    if (distance < nearestDistance) {
      nearest = candidate;
      nearestDistance = distance;
    }
  }
  return nearest;
}
