/**
 * From the learner's taps to the loci of a curved arrow (docs/schema-design.md section 2, "From a
 * learner's tap to a destination locus").
 *
 * Source (decided 2026-11-25): a lone pair or an unpaired electron is its own locus. A bond is one
 * pick target; picked as a source it gives its π electrons while the arrows drawn so far in this
 * set leave some, then its σ electrons. A double bond's first pair arrow is therefore π and a
 * second σ (a bond broken completely); a fish-hook takes one electron at a time. Tapping an atom
 * is not a source.
 *
 * Destination, for the source's atom(s):
 *   lp/rad on X   atom X: refused; atom Y not bonded to X: σ X-Y; atom Y bonded to X, or the
 *                 bond X–Y: π X-Y; any other bond: refused
 *   bond A–B      atom A or B: lp (rad for a fish-hook) on it; a bond B–C: π B-C; the bond A–B
 *                 itself or a bond touching neither: refused; atom Y bonded to exactly one end
 *                 (A): the 1,2-shift σ B-Y if one is offered onto Y, otherwise π A-Y; atom Y
 *                 bonded to neither: the new bond to Y that newBondDestinations.ts offers.
 * Which atom forms the bond (issue #23, decided 2026-11-29, replacing the dashed new-bond places
 * of item 10g): when new bonds to Y are offered from both A and B, the tap on Y is a forming atom
 * choice. The learner then taps A or B (shown with badges ① ②): chosenFormingAtom() says which
 * new bond that tap means. Before, a new bond was pointed at as its own dashed line, and pointing
 * at Y picked the shorter one: in propene + HBr the H is drawn above the central carbon, so the
 * CH₂ end could hardly be chosen.
 * Every way of choosing a place (tap, keyboard, pointer) goes through destinationDecision, so a
 * place means the same thing however it is chosen. Tapping a lone pair or an unpaired electron as
 * a destination means tapping its atom.
 */
import type {
  AtomLabel,
  BondLocus,
  CurvedArrow,
  ElectronLocus,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import { type StateGraph, bondKey, isDBlockMetal } from "../../core/stateGraphs/stateGraph.js";
import { newBondDestinations } from "./newBondDestinations.js";

export type ArrowType = "pair" | "fishHook";

/** What the learner tapped (a pick target, without its drawing). */
export type TappedPlace =
  | { readonly placeKind: "atom"; readonly mapNumber: number }
  | { readonly placeKind: "lonePair"; readonly mapNumber: number }
  | { readonly placeKind: "unpairedElectron"; readonly mapNumber: number }
  | { readonly placeKind: "bond"; readonly mapNumbers: readonly [number, number] };

export type SourcePick =
  | { readonly pickOutcome: "source"; readonly source: ElectronLocus }
  | { readonly pickOutcome: "refused"; readonly refusalMessage: string };

/** One way a tapped atom can be bonded to: from this source atom, giving this destination. */
export interface FormingAtomOption {
  readonly formingMapNumber: number;
  readonly destination: ElectronLocus;
}

/** A tapped atom either end of the source bond could bond to: the learner taps one of them. */
export interface FormingAtomChoice {
  readonly targetMapNumber: number;
  readonly options: readonly FormingAtomOption[];
}

export type DestinationPick =
  | { readonly pickOutcome: "destination"; readonly destination: ElectronLocus }
  | { readonly pickOutcome: "formingAtomChoice"; readonly formingAtomChoice: FormingAtomChoice }
  | { readonly pickOutcome: "refused"; readonly refusalMessage: string };

/**
 * The new bond a tap chooses while the learner is asked which atom forms it: the option whose
 * forming atom was tapped (or a lone pair or unpaired electron on it), or null for any other
 * place, which the caller treats as a fresh destination tap.
 */
export function chosenFormingAtom(
  formingAtomChoice: FormingAtomChoice,
  tapped: TappedPlace,
): ElectronLocus | null {
  if (tapped.placeKind === "bond") {
    return null;
  }
  const chosen = formingAtomChoice.options.find(
    (option) => option.formingMapNumber === tapped.mapNumber,
  );
  return chosen?.destination ?? null;
}

export function electronsMovedBy(arrowType: ArrowType): 1 | 2 {
  return arrowType === "pair" ? 2 : 1;
}

const START_FROM_ELECTRONS =
  "Start from electrons: tap a lone pair, a bond or an unpaired electron.";
const UNPAIRED_NEEDS_FISH_HOOK =
  "An unpaired electron moves on its own: switch to the fish-hook arrow (⇀).";
const BOND_EMPTY = "This bond has no electrons left to move in this step.";
const NOT_TO_ITSELF = "An arrow cannot end where it starts. Tap another atom or a bond.";
const NO_BOND_TO_ATOM = "These electrons cannot form a bond to that atom in this step.";
const NOT_NEXT_TO_SOURCE =
  "Electrons move to a neighbouring place: an atom, or a bond that touches where they start.";

function atomLabelOf(graph: StateGraph, mapNumber: number): AtomLabel {
  const atom = graph.mapNumberToAtom.get(mapNumber);
  if (atom === undefined) {
    throw new Error(`the state has no atom with map number ${String(mapNumber)}`);
  }
  return { element: atom.element, mapNumber };
}

function atomLocus(
  graph: StateGraph,
  locusKind: "lonePair" | "unpairedElectron",
  mapNumber: number,
): ElectronLocus {
  return { locusKind, atoms: [atomLabelOf(graph, mapNumber)] };
}

function bondLocus(
  graph: StateGraph,
  locusKind: "sigmaBond" | "piBond",
  first: number,
  second: number,
): ElectronLocus {
  const [smaller, larger] = first < second ? [first, second] : [second, first];
  return { locusKind, atoms: [atomLabelOf(graph, smaller), atomLabelOf(graph, larger)] };
}

function bonded(graph: StateGraph, first: number, second: number): boolean {
  return graph.bondToOrder.has(bondKey(first, second));
}

/** Electrons the drawn arrows already take from the bond's σ or π part. */
function electronsTaken(
  drawnArrows: readonly CurvedArrow[],
  locusKind: "sigmaBond" | "piBond",
  key: string,
): number {
  return drawnArrows
    .filter(({ source }) => {
      const [first, second = 0] = source.atoms.map((atom) => atom.mapNumber);
      return source.locusKind === locusKind && bondKey(first ?? 0, second) === key;
    })
    .reduce((sum, curvedArrow) => sum + curvedArrow.electronsMoved, 0);
}

export function tapToSourceLocus(
  graph: StateGraph,
  tapped: TappedPlace,
  drawnArrows: readonly CurvedArrow[],
  arrowType: ArrowType,
): SourcePick {
  const refused = (refusalMessage: string): SourcePick => ({
    pickOutcome: "refused",
    refusalMessage,
  });
  if (tapped.placeKind === "atom") {
    // A d-block metal's d electrons are drawn as one label; a tap on the metal means them too.
    const atom = graph.mapNumberToAtom.get(tapped.mapNumber);
    const hasDElectrons =
      atom !== undefined &&
      isDBlockMetal(atom.element) &&
      atom.nonbondingElectronCount >= electronsMovedBy(arrowType);
    return hasDElectrons
      ? { pickOutcome: "source", source: atomLocus(graph, "lonePair", tapped.mapNumber) }
      : refused(START_FROM_ELECTRONS);
  }
  if (tapped.placeKind === "lonePair") {
    return { pickOutcome: "source", source: atomLocus(graph, "lonePair", tapped.mapNumber) };
  }
  if (tapped.placeKind === "unpairedElectron") {
    return arrowType === "pair"
      ? refused(UNPAIRED_NEEDS_FISH_HOOK)
      : { pickOutcome: "source", source: atomLocus(graph, "unpairedElectron", tapped.mapNumber) };
  }
  const [first, second] = tapped.mapNumbers;
  const key = bondKey(first, second);
  const bondOrder = graph.bondToOrder.get(key) ?? 0;
  const moved = electronsMovedBy(arrowType);
  if (2 * (bondOrder - 1) - electronsTaken(drawnArrows, "piBond", key) >= moved) {
    return { pickOutcome: "source", source: bondLocus(graph, "piBond", first, second) };
  }
  if (bondOrder >= 1 && 2 - electronsTaken(drawnArrows, "sigmaBond", key) >= moved) {
    return { pickOutcome: "source", source: bondLocus(graph, "sigmaBond", first, second) };
  }
  return refused(BOND_EMPTY);
}

function fromAtomSource(
  graph: StateGraph,
  sourceAtom: number,
  tapped: TappedPlace,
): DestinationPick {
  const refused = (refusalMessage: string): DestinationPick => ({
    pickOutcome: "refused",
    refusalMessage,
  });
  if (tapped.placeKind === "bond") {
    const [first, second] = tapped.mapNumbers;
    if (first !== sourceAtom && second !== sourceAtom) {
      return refused(NOT_NEXT_TO_SOURCE);
    }
    return { pickOutcome: "destination", destination: bondLocus(graph, "piBond", first, second) };
  }
  if (tapped.mapNumber === sourceAtom) {
    return refused(NOT_TO_ITSELF);
  }
  const locusKind = bonded(graph, sourceAtom, tapped.mapNumber) ? "piBond" : "sigmaBond";
  return {
    pickOutcome: "destination",
    destination: bondLocus(graph, locusKind, sourceAtom, tapped.mapNumber),
  };
}

/** What a bond or one of the source's own atoms means; any other atom is null (atomMeanings). */
function fromBondSource(
  graph: StateGraph,
  [first, second]: readonly [number, number],
  tapped: TappedPlace,
  arrowType: ArrowType,
): DestinationPick | null {
  const refused = (refusalMessage: string): DestinationPick => ({
    pickOutcome: "refused",
    refusalMessage,
  });
  if (tapped.placeKind === "bond") {
    const shared = tapped.mapNumbers.filter(
      (mapNumber) => mapNumber === first || mapNumber === second,
    );
    if (shared.length === 2) {
      return refused(NOT_TO_ITSELF);
    }
    return shared.length === 1
      ? {
          pickOutcome: "destination",
          destination: bondLocus(graph, "piBond", ...tapped.mapNumbers),
        }
      : refused(NOT_NEXT_TO_SOURCE);
  }
  const target = tapped.mapNumber;
  if (target === first || target === second) {
    const locusKind = arrowType === "pair" ? "lonePair" : "unpairedElectron";
    return { pickOutcome: "destination", destination: atomLocus(graph, locusKind, target) };
  }
  return null;
}

/** The new bond from the source bond that a 1,2-shift onto `target` would form, if offered. */
function shiftOnto(
  offered: readonly ElectronLocus[],
  sourceAtoms: readonly number[],
  target: number,
): ElectronLocus | undefined {
  if (sourceAtoms.includes(target)) {
    return undefined;
  }
  return offered.find((newBond) => {
    const atoms = newBond.atoms.map((atom) => atom.mapNumber);
    return atoms.includes(target) && sourceAtoms.some((atom) => atoms.includes(atom));
  });
}

/** The destination decision for one picked source: see destinationDecision(). */
export interface DestinationDecision {
  /** The new bonds the source could form (newBondDestinations.ts). */
  readonly offeredNewBonds: readonly BondLocus[];
  /** What a chosen place means for this source. */
  readonly destinationOf: (tapped: TappedPlace) => DestinationPick;
}

/**
 * What tapping atom Y (not in the source bond A–B) means: the 1,2-shift onto Y or the π bond to
 * the end Y is bonded to, or the new bonds offered to Y. One meaning is the destination; one from
 * each end is a forming atom choice, in the order of the source's atoms.
 */
function atomMeanings(
  graph: StateGraph,
  sourceAtoms: readonly [number, number],
  target: number,
  offered: readonly BondLocus[],
): DestinationPick {
  const [first, second] = sourceAtoms;
  const nextToOneEnd = bonded(graph, first, target) !== bonded(graph, second, target);
  // An atom a 1,2-shift lands on means the shift (its π bond is the bond itself, tapped as a bond).
  const shift = nextToOneEnd ? shiftOnto(offered, sourceAtoms, target) : undefined;
  if (nextToOneEnd && shift === undefined) {
    const partner = bonded(graph, first, target) ? first : second;
    return { pickOutcome: "destination", destination: bondLocus(graph, "piBond", partner, target) };
  }
  const options = sourceAtoms.flatMap((formingMapNumber) => {
    const key = bondKey(formingMapNumber, target);
    const newBond = offered.find(
      (candidate) => bondKey(candidate.atoms[0].mapNumber, candidate.atoms[1].mapNumber) === key,
    );
    return newBond === undefined ? [] : [{ formingMapNumber, destination: newBond }];
  });
  const [only, ...others] = options;
  if (only === undefined) {
    return { pickOutcome: "refused", refusalMessage: NO_BOND_TO_ATOM };
  }
  return others.length === 0
    ? { pickOutcome: "destination", destination: only.destination }
    : { pickOutcome: "formingAtomChoice", formingAtomChoice: { targetMapNumber: target, options } };
}

function destinationAmong(
  graph: StateGraph,
  source: ElectronLocus,
  tapped: TappedPlace,
  arrowType: ArrowType,
  offered: readonly BondLocus[],
): DestinationPick {
  const [first, second] = source.atoms.map((atom) => atom.mapNumber);
  if (second === undefined || first === undefined) {
    return fromAtomSource(graph, first ?? 0, tapped);
  }
  const fromBond = fromBondSource(graph, [first, second], tapped, arrowType);
  if (fromBond !== null || tapped.placeKind === "bond") {
    return fromBond ?? { pickOutcome: "refused", refusalMessage: NOT_NEXT_TO_SOURCE };
  }
  return atomMeanings(graph, [first, second], tapped.mapNumber, offered);
}

/**
 * The one rule for what a chosen place means, whether it was tapped, chosen by keyboard or
 * pointed at (destinationTargets.ts lays the same places out on the drawing): see the module
 * comment and docs/schema-design.md §2 "Where the electrons can go". The new bonds offered are
 * worked out once, so deciding many places for one source stays quick (issue #1).
 */
export function destinationDecision(
  graph: StateGraph,
  source: ElectronLocus,
  arrowType: ArrowType,
  drawnArrows: readonly CurvedArrow[] = [],
): DestinationDecision {
  const offeredNewBonds = newBondDestinations(graph, source, drawnArrows);
  return {
    offeredNewBonds,
    destinationOf: (tapped) => destinationAmong(graph, source, tapped, arrowType, offeredNewBonds),
  };
}

/** What one chosen place means for the source (destinationDecision() for a single place). */
export function tapToDestinationLocus(
  graph: StateGraph,
  source: ElectronLocus,
  tapped: TappedPlace,
  arrowType: ArrowType,
  drawnArrows: readonly CurvedArrow[] = [],
): DestinationPick {
  return destinationDecision(graph, source, arrowType, drawnArrows).destinationOf(tapped);
}

/** What a session keeps between taps while an arrow is being picked. */
export interface PickingProgress {
  /** The source picked, waiting for a destination tap. */
  readonly pendingSource: ElectronLocus | null;
  /** A tapped atom either end of the source bond could bond to: which atom forms it (issue #23). */
  readonly formingAtomChoice: FormingAtomChoice | null;
  /** Why the last tap was refused (in a step session, also why a check did not run). */
  readonly pickMessage: string | null;
}

export const NOTHING_PICKED: PickingProgress = {
  pendingSource: null,
  formingAtomChoice: null,
  pickMessage: null,
};

/** A tap's result: the picking goes on (a source, a choice, a refusal), or an arrow is drawn. */
export type TapResult =
  | { readonly tapOutcome: "picking"; readonly progress: PickingProgress }
  | { readonly tapOutcome: "arrow"; readonly curvedArrow: CurvedArrow };

function destinationTapResult(
  progress: PickingProgress & { readonly pendingSource: ElectronLocus },
  pick: DestinationPick,
  arrowType: ArrowType,
): TapResult {
  switch (pick.pickOutcome) {
    case "refused":
      return {
        tapOutcome: "picking",
        progress: { ...progress, formingAtomChoice: null, pickMessage: pick.refusalMessage },
      };
    case "formingAtomChoice":
      return {
        tapOutcome: "picking",
        progress: { ...progress, formingAtomChoice: pick.formingAtomChoice, pickMessage: null },
      };
    case "destination":
      return {
        tapOutcome: "arrow",
        curvedArrow: {
          source: progress.pendingSource,
          destination: pick.destination,
          electronsMoved: electronsMovedBy(arrowType),
        },
      };
  }
}

/**
 * One tap of the learner (or of the author in Create): it picks the source, then the
 * destination. While the learner is asked which atom forms a bond, a tap on one of the forming
 * atoms chooses it; any other tap is a fresh destination tap.
 */
export function tapWhilePicking(
  graph: StateGraph,
  progress: PickingProgress,
  tapped: TappedPlace,
  arrowType: ArrowType,
  drawnArrows: readonly CurvedArrow[],
): TapResult {
  const source = progress.pendingSource;
  if (source === null) {
    const sourcePick = tapToSourceLocus(graph, tapped, drawnArrows, arrowType);
    const picked: PickingProgress =
      sourcePick.pickOutcome === "source"
        ? { ...NOTHING_PICKED, pendingSource: sourcePick.source }
        : { ...NOTHING_PICKED, pickMessage: sourcePick.refusalMessage };
    return { tapOutcome: "picking", progress: picked };
  }
  const chosen =
    progress.formingAtomChoice === null
      ? null
      : chosenFormingAtom(progress.formingAtomChoice, tapped);
  const pick: DestinationPick =
    chosen === null
      ? tapToDestinationLocus(graph, source, tapped, arrowType, drawnArrows)
      : { pickOutcome: "destination", destination: chosen };
  return destinationTapResult({ ...progress, pendingSource: source }, pick, arrowType);
}
