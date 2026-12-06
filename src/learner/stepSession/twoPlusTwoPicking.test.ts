/** Tests for newBondDestinations.ts on an intramolecular [2+2] (a cyclobutane between two C=C). */
import { expect, test } from "vitest";
import {
  type ElectronLocus,
  formatElectronLocus,
  parseCurvedArrow,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import { stateGraphFromMappedSmiles } from "../../core/stateGraphs/mappedSmilesReading.js";
import { type SourcePick, type TappedPlace, tapToSourceLocus } from "./arrowPicking.js";
import { newBondDestinations } from "./newBondDestinations.js";

/** Eaton's cubane: the ketal of the endo dimer, its C3=C4 and C12=C13 face to face. */
const DIMER_KETAL = stateGraphFromMappedSmiles(
  "[C:1]12([C:2]3([Br:7])[CH:3]=[CH:4][CH:5]1[CH:15]1[C:11](=[O:16])[C:12]([Br:17])=[CH:13]" +
    "[CH:14]31)[O:30][CH2:32][CH2:33][O:31]2",
);

const bond = (first: number, second: number): TappedPlace => ({
  placeKind: "bond",
  mapNumbers: [first, second],
});

function sourceOf(pick: SourcePick): ElectronLocus {
  if (pick.pickOutcome !== "source") {
    throw new Error(`expected a source, got ${pick.refusalMessage}`);
  }
  return pick.source;
}

function newBonds(
  graph: ReturnType<typeof stateGraphFromMappedSmiles>,
  sourceBond: [number, number],
  drawn: string[] = [],
): string[] {
  const drawnArrows = drawn.map(parseCurvedArrow);
  const source = sourceOf(tapToSourceLocus(graph, bond(...sourceBond), drawnArrows, "pair"));
  return newBondDestinations(graph, source, drawnArrows).map(formatElectronLocus);
}

test("[2+2]: a C=C closes onto a facing C=C three bonds away (Eaton's cage closure)", () => {
  // C13 and C3 are three bonds apart (C13–C14–C2–C3); C3's partner C4 is four from C12.
  expect(newBonds(DIMER_KETAL, [12, 13])).toContain("σ C3-C13");
  expect(newBonds(DIMER_KETAL, [3, 4], ["π C12-C13 -> σ C3-C13"])).toContain("σ C4-C12");
});

test("no [2+2] across a 1,5-diene or within a diene", () => {
  // Hexa-1,5-diene: C5's partner C6 is five bonds from C1, so C2–C5 stays out (a Cope substrate).
  const hexadiene = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH2:3][CH2:4][CH:5]=[CH2:6]");
  expect(newBonds(hexadiene, [1, 2])).not.toContain("σ C2-C5");
  // Butadiene: C4's partner C3 lies between, so its own closure to cyclobutene stays out.
  const butadiene = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH:3]=[CH2:4]");
  expect(newBonds(butadiene, [1, 2])).not.toContain("σ C1-C4");
});
