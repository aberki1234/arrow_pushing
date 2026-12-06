/**
 * The new bonds a bond source could form (point and snap, decided 2026-11-26, build item 10g;
 * docs/SPEC.md §3). The learner points at one of them, drawn dashed between its two atoms,
 * instead of tapping an atom and choosing from a menu. Only the chemistry is decided here; which
 * of them are near enough in the drawing to show is moleculeDrawing's (newBondTargets.ts).
 *
 * Rules, for a source bond A–B and a new bond from B to an atom Y (and likewise from A):
 *   - Y must be able to take a bond (canTakeBond): electron-poor, positively charged (P⁺ of an
 *     ylide), with a π bond to give up, a radical, an H on O, N, S or a halogen (passed across)
 *     or a hydride on B, Al, Si or Sn (passed across: hydroboration drawn from the π bond),
 *     or bonded to a leaving group (O, S, a halogen, or N⁺≡N leaving as N₂) or to a d-block metal
 *     (its M–C bond breaking in a reductive elimination). So a methyl carbon
 *     or water's oxygen is never offered.
 *   - Y in another molecule: kept.
 *   - Y two bonds from B: kept as a 1,2-shift (Y bonded to A, B moving across) onto an
 *     electron-poor Y (C, N or O short of an octet, or losing a σ bond to an arrow already drawn
 *     in this set), or bonded by a single bond to a leaving group: O, S or a halogen, or an N⁺≡N
 *     that leaves as N₂; or as a three-membered ring closing onto a Y bonded by a single bond to a
 *     leaving group outside the ring (the epoxide of a peroxide enolate, Darzens, Favorskii).
 *   - Y two bonds from B through a d-block metal A (B and Y both bonded to it): kept, the
 *     reductive elimination of B–Y (docs/transition-metals.md).
 *   - Y three bonds away (a four-membered ring): kept only from a π source, as a 6π or 8π
 *     electrocyclic closure: Y ends a conjugated triene or tetraene that starts with the source
 *     bond (a cyclooctatriene's 6π closure); or as a [2+2] between two facing C=C bonds: Y is one
 *     end of another C=C whose far end Z is four bonds from A, so A–Z closes the cyclobutane too
 *     (Eaton's cubane cage closure). Otherwise left out (butadiene's own C1–C4, a 1,5-diene's
 *     C2–C5).
 *   - Four or more bonds away: kept (a ring closure).
 *   - Nothing from a hydrogen a drawn arrow is already bonding to something else (a base taking
 *     it), and no bond a drawn arrow already forms. None of this depends on the order the arrows
 *     are drawn in (a 1,2-shift is offered onto an atom bonded to a leaving group, before or after
 *     the leaving group is drawn going).
 * A lone pair or an unpaired electron needs none: tapping the atom says which bond it forms.
 */
import type {
  BondLocus,
  CurvedArrow,
  ElectronLocus,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import {
  ELEMENT_TO_VALENCE_ELECTRONS as VALENCE_ELECTRONS,
  type StateGraph,
  bondKey,
  bondKeyMapNumbers,
  bondedNeighbours,
  isDBlockMetal,
} from "../../core/stateGraphs/stateGraph.js";

/** Atoms short of an octet here are electron-poor (a carbocation, a Lewis acid). */
const OCTET_ELEMENTS = new Set(["B", "Al", "C", "N", "O"]);

/** An H bonded to one of these can be passed across to a new bond. */
const PROTON_DONOR_ELEMENTS = new Set(["N", "O", "S", "F", "Cl", "Br", "I"]);
/** An H bonded to one of these is a hydride that can be passed across (borane, an alane). */
const HYDRIDE_DONOR_ELEMENTS = new Set(["B", "Al", "Si", "Sn"]);
/** A bond from an atom to one of these can break as the atom takes a new bond. */
const LEAVING_GROUP_ELEMENTS = new Set(["O", "S", "F", "Cl", "Br", "I"]);
const SMALLEST_RING_CLOSURE_DISTANCE = 4;

function neighboursOf(graph: StateGraph, mapNumber: number): number[] {
  return bondedNeighbours(graph, mapNumber).map((neighbour) => neighbour.mapNumber);
}

/** Bonds between `start` and every atom of its molecule (breadth first). */
function bondDistancesFrom(graph: StateGraph, start: number): Map<number, number> {
  const distances = new Map([[start, 0]]);
  const queue = [start];
  for (let current = queue.shift(); current !== undefined; current = queue.shift()) {
    for (const neighbour of neighboursOf(graph, current)) {
      if (!distances.has(neighbour)) {
        distances.set(neighbour, (distances.get(current) ?? 0) + 1);
        queue.push(neighbour);
      }
    }
  }
  return distances;
}

function valenceElectronsOf(graph: StateGraph, mapNumber: number): number {
  const atom = graph.mapNumberToAtom.get(mapNumber);
  let bondingElectrons = 2 * (atom?.hydrogenCount ?? 0);
  for (const { bondOrder } of bondedNeighbours(graph, mapNumber)) {
    bondingElectrons += 2 * bondOrder;
  }
  return bondingElectrons + (atom?.nonbondingElectronCount ?? 0);
}

function touches(locus: ElectronLocus, mapNumber: number): boolean {
  return locus.atoms.some((atom) => atom.mapNumber === mapNumber);
}

function isElectronPoor(
  graph: StateGraph,
  mapNumber: number,
  drawnArrows: readonly CurvedArrow[],
): boolean {
  const element = graph.mapNumberToAtom.get(mapNumber)?.element ?? "";
  if (OCTET_ELEMENTS.has(element) && valenceElectronsOf(graph, mapNumber) < 8) {
    return true;
  }
  return drawnArrows.some(
    ({ source, destination }) =>
      source.locusKind === "sigmaBond" &&
      touches(source, mapNumber) &&
      !touches(destination, mapNumber),
  );
}

function bondOrdersOf(graph: StateGraph, mapNumber: number): number[] {
  return bondedNeighbours(graph, mapNumber).map((neighbour) => neighbour.bondOrder);
}

function formalChargeOf(graph: StateGraph, mapNumber: number): number {
  const atom = graph.mapNumberToAtom.get(mapNumber);
  if (atom === undefined) {
    return 0;
  }
  const bondOrderSum = bondOrdersOf(graph, mapNumber).reduce((sum, order) => sum + order, 0);
  return (
    (VALENCE_ELECTRONS.get(atom.element) ?? 0) -
    atom.nonbondingElectronCount -
    bondOrderSum -
    atom.hydrogenCount
  );
}

function hasPiBond(graph: StateGraph, mapNumber: number): boolean {
  return bondOrdersOf(graph, mapNumber).some((order) => order > 1);
}

function elementOf(graph: StateGraph, mapNumber: number): string {
  return graph.mapNumberToAtom.get(mapNumber)?.element ?? "";
}

/**
 * Whether an H can be passed to a new bond: on O, N, S or a halogen, a hydride on B, Al, Si or Sn,
 * or an acidic C–H (its carbon next to a π bond or a positive atom: an α-H, the CH of a
 * phosphonium salt).
 */
function isTransferableHydrogen(graph: StateGraph, hydrogen: number): boolean {
  return neighboursOf(graph, hydrogen).some((carrier) => {
    const element = elementOf(graph, carrier);
    if (PROTON_DONOR_ELEMENTS.has(element) || HYDRIDE_DONOR_ELEMENTS.has(element)) {
      return true;
    }
    return (
      element === "C" &&
      neighboursOf(graph, carrier).some(
        (next) => next !== hydrogen && (hasPiBond(graph, next) || formalChargeOf(graph, next) > 0),
      )
    );
  });
}

/** Whether `mapNumber` could take a new bond (see the module comment). */
function canTakeBond(
  graph: StateGraph,
  mapNumber: number,
  drawnArrows: readonly CurvedArrow[],
): boolean {
  const atom = graph.mapNumberToAtom.get(mapNumber);
  if (atom === undefined) {
    return false;
  }
  if (atom.element === "H") {
    return isTransferableHydrogen(graph, mapNumber);
  }
  return (
    isElectronPoor(graph, mapNumber, drawnArrows) ||
    formalChargeOf(graph, mapNumber) > 0 ||
    hasPiBond(graph, mapNumber) ||
    atom.nonbondingElectronCount % 2 === 1 ||
    neighboursOf(graph, mapNumber).some(
      (neighbour) =>
        LEAVING_GROUP_ELEMENTS.has(elementOf(graph, neighbour)) ||
        leavesAsDinitrogen(graph, neighbour) ||
        isDBlockMetal(elementOf(graph, neighbour)),
    )
  );
}

function sigmaBond(graph: StateGraph, first: number, second: number): BondLocus {
  const [smaller, larger] = first < second ? [first, second] : [second, first];
  const label = (mapNumber: number): { element: string; mapNumber: number } => ({
    element: graph.mapNumberToAtom.get(mapNumber)?.element ?? "",
    mapNumber,
  });
  return { locusKind: "sigmaBond", atoms: [label(smaller), label(larger)] };
}

/**
 * Whether `nitrogen` is N⁺ triple-bonded to another N, so it leaves as N₂ (a diazonium ion, a diazo
 * compound, an acyl azide).
 */
function leavesAsDinitrogen(graph: StateGraph, nitrogen: number): boolean {
  return (
    elementOf(graph, nitrogen) === "N" &&
    formalChargeOf(graph, nitrogen) > 0 &&
    bondedNeighbours(graph, nitrogen).some(
      (neighbour) => neighbour.bondOrder === 3 && elementOf(graph, neighbour.mapNumber) === "N",
    )
  );
}

/**
 * Whether the bond from `target` to `neighbour` is a single bond to a leaving group: C–Br, C–OH₂⁺,
 * O–O, or C–N₂⁺ and N–N₂⁺ (Curtius, Tiffeneau–Demjanov, Wolff). A C=O is not: a carbonyl carbon is
 * no shift target.
 */
function isSingleBondToLeavingGroup(graph: StateGraph, target: number, neighbour: number): boolean {
  if (graph.bondToOrder.get(bondKey(target, neighbour)) !== 1) {
    return false;
  }
  return (
    LEAVING_GROUP_ELEMENTS.has(elementOf(graph, neighbour)) || leavesAsDinitrogen(graph, neighbour)
  );
}

/**
 * Whether a new bond from `former` (one end of the source bond) to `target` is offered, given the
 * bond distances from `former` (worked out once per source end, not once per target: issue #1).
 */
function isOffered(
  graph: StateGraph,
  [former, other, target]: readonly [number, number, number],
  distancesFromFormer: ReadonlyMap<number, number>,
  drawnArrows: readonly CurvedArrow[],
  isPiSource: boolean,
): boolean {
  const distance = distancesFromFormer.get(target);
  if (distance === undefined) {
    return true;
  }
  if (distance === 2) {
    // A 1,2-shift onto an atom that is electron-poor, or will be as a leaving group goes (drawn
    // before or after the shift: the order the arrows are drawn in does not matter).
    // Otherwise a three-membered ring closing onto an atom that loses a leaving group outside the
    // ring (an epoxide from a peroxide enolate, Darzens, Favorskii).
    const isShiftOfFormer = graph.bondToOrder.has(bondKey(other, target));
    const losesLeavingGroup = neighboursOf(graph, target).some(
      (neighbour) =>
        neighbour !== other &&
        distancesFromFormer.get(neighbour) !== 1 &&
        isSingleBondToLeavingGroup(graph, target, neighbour),
    );
    // Reductive elimination: two atoms bonded to one d-block metal bond to each other.
    const isReductiveElimination = isShiftOfFormer && isDBlockMetal(elementOf(graph, other));
    return isShiftOfFormer
      ? isReductiveElimination || isElectronPoor(graph, target, drawnArrows) || losesLeavingGroup
      : losesLeavingGroup;
  }
  // Three bonds away, a four-membered ring only as a 6π or 8π electrocyclic closure: the two ends
  // of a conjugated triene or tetraene that starts with the source π bond (a cyclooctatriene,
  // whose ends are three bonds apart across the ring). Butadiene's own closure to cyclobutene is
  // not offered: it would clutter every diene (a Diels–Alder) for a reaction rarely drawn.
  if (distance === 3) {
    return (
      isPiSource &&
      (endsConjugatedPolyene(graph, former, other, target) ||
        facesAlkene(graph, other, target, distancesFromFormer))
    );
  }
  return distance >= SMALLEST_RING_CLOSURE_DISTANCE;
}

/** How far apart the far ends of two C=C bonds are when a [2+2] between them is offered. */
const TWO_PLUS_TWO_FAR_END_DISTANCE = 4;

/**
 * Whether `target` (three bonds from the source's forming end) is one end of a C=C whose far end is
 * four bonds from the source's other end `other`, so the two C=C bonds can close a cyclobutane (an
 * intramolecular [2+2]). The far end must not lie between them (butadiene) and must not be five
 * bonds away (a 1,5-diene's crossed closure, not offered).
 */
function facesAlkene(
  graph: StateGraph,
  other: number,
  target: number,
  distancesFromFormer: ReadonlyMap<number, number>,
): boolean {
  const targetDistance = distancesFromFormer.get(target) ?? 0;
  const distancesFromOther = bondDistancesFrom(graph, other);
  return neighboursOf(graph, target).some(
    (farEnd) =>
      graph.bondToOrder.get(bondKey(target, farEnd)) === 2 &&
      (distancesFromFormer.get(farEnd) ?? 0) > targetDistance &&
      distancesFromOther.get(farEnd) === TWO_PLUS_TWO_FAR_END_DISTANCE,
  );
}

/** The fewest and most π bonds an offered electrocyclic closure joins the ends of (6π, 8π). */
const SMALLEST_ELECTROCYCLIC_PI_BOND_COUNT = 3;
const LARGEST_ELECTROCYCLIC_PI_BOND_COUNT = 4;

/**
 * Whether `target` ends a conjugated polyene that starts with the double bond former=other:
 * from `other`, single and double bonds alternate, the last a double bond onto `target`.
 */
function endsConjugatedPolyene(
  graph: StateGraph,
  former: number,
  other: number,
  target: number,
): boolean {
  const order = (atomA: number, atomB: number): number | undefined =>
    graph.bondToOrder.get(bondKey(atomA, atomB));
  if ((order(former, other) ?? 0) < 2) {
    return false;
  }
  const extend = (end: number, visited: ReadonlySet<number>, piBondCount: number): boolean =>
    piBondCount < LARGEST_ELECTROCYCLIC_PI_BOND_COUNT &&
    neighboursOf(graph, end).some(
      (single) =>
        !visited.has(single) &&
        order(end, single) === 1 &&
        neighboursOf(graph, single).some(
          (double) =>
            !visited.has(double) &&
            double !== end &&
            order(single, double) === 2 &&
            ((double === target && piBondCount + 1 >= SMALLEST_ELECTROCYCLIC_PI_BOND_COUNT) ||
              extend(double, new Set([...visited, single, double]), piBondCount + 1)),
        ),
    );
  return extend(other, new Set([former, other]), 1);
}

/**
 * The new bonds the drawn arrows have already given their pair. Two fish-hooks meet in one bond,
 * so a bond is formed (and its atoms taken) only once it has both electrons.
 */
function formedBondKeys(drawnArrows: readonly CurvedArrow[]): Set<string> {
  const keyToElectrons = new Map<string, number>();
  for (const { destination, electronsMoved } of drawnArrows) {
    if (destination.locusKind === "sigmaBond") {
      const [atomA, atomB] = destination.atoms;
      const key = bondKey(atomA.mapNumber, atomB.mapNumber);
      keyToElectrons.set(key, (keyToElectrons.get(key) ?? 0) + electronsMoved);
    }
  }
  return new Set([...keyToElectrons].filter(([, electrons]) => electrons >= 2).map(([key]) => key));
}

/** The σ bonds the source bond could form, in map number order; none for an atom source. */
export function newBondDestinations(
  graph: StateGraph,
  source: ElectronLocus,
  drawnArrows: readonly CurvedArrow[],
): BondLocus[] {
  const [first, second] = source.atoms.map((atom) => atom.mapNumber);
  if (first === undefined || second === undefined) {
    return [];
  }
  const formed = formedBondKeys(drawnArrows);
  const isPiSource = source.locusKind === "piBond";
  // A hydrogen makes one bond: once a drawn arrow bonds it (a base taking it), it cannot also
  // shift. A heavier atom can form a second new bond in the same step (the epoxide oxygen).
  const alreadyBonding = (mapNumber: number): boolean =>
    elementOf(graph, mapNumber) === "H" &&
    [...formed].some((key) => bondKeyMapNumbers(key).includes(mapNumber));
  const keys = new Set<string>();
  for (const [former, other] of [
    [first, second],
    [second, first],
  ] as const) {
    if (alreadyBonding(former)) {
      continue;
    }
    const distancesFromFormer = bondDistancesFrom(graph, former);
    for (const target of graph.mapNumberToAtom.keys()) {
      const key = bondKey(former, target);
      const isCandidate =
        target !== former &&
        target !== other &&
        !graph.bondToOrder.has(key) &&
        !formed.has(key) &&
        canTakeBond(graph, target, drawnArrows) &&
        isOffered(graph, [former, other, target], distancesFromFormer, drawnArrows, isPiSource);
      if (isCandidate) {
        keys.add(key);
      }
    }
  }
  return [...keys]
    .map(bondKeyMapNumbers)
    .sort(([firstA, secondA], [firstB, secondB]) => firstA - firstB || secondA - secondB)
    .map(([first, second]) => sigmaBond(graph, first, second));
}
