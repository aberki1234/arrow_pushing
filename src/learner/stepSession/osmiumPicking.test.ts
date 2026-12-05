/** Tests for arrowPicking.ts and newBondDestinations.ts on osmium (docs/transition-metals.md). */
import { expect, test } from "vitest";
import {
  type ElectronLocus,
  formatElectronLocus,
  parseCurvedArrow,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import { stateGraphFromMappedSmiles } from "../../core/stateGraphs/mappedSmilesReading.js";
import {
  type DestinationPick,
  type SourcePick,
  type TappedPlace,
  tapToDestinationLocus,
  tapToSourceLocus,
} from "./arrowPicking.js";
import { newBondDestinations } from "./newBondDestinations.js";

const ALKENE_AND_OSMIUM_TETROXIDE = stateGraphFromMappedSmiles(
  "[CH2:1]=[CH2:2].[O:4]=[Os:3](=[O:5])(=[O:6])=[O:7]",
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

function destinationText(pick: DestinationPick): string {
  return pick.pickOutcome === "destination" ? formatElectronLocus(pick.destination) : "none";
}

function newBondsFrom(sourceBond: [number, number], drawn: string[]): string[] {
  const drawnArrows = drawn.map(parseCurvedArrow);
  const source = sourceOf(
    tapToSourceLocus(ALKENE_AND_OSMIUM_TETROXIDE, bond(...sourceBond), drawnArrows, "pair"),
  );
  return newBondDestinations(ALKENE_AND_OSMIUM_TETROXIDE, source, drawnArrows).map(
    formatElectronLocus,
  );
}

test("OsO4's [3+2] with an alkene can be drawn: two new C–O bonds, an O=Os π bond to Os", () => {
  expect(newBondsFrom([3, 5], [])).toContain("σ C1-O5");
  expect(newBondsFrom([1, 2], ["π Os3-O5 -> σ C1-O5"])).toContain("σ C2-O4");
  const drawn = ["π Os3-O5 -> σ C1-O5", "π C1-C2 -> σ C2-O4"].map(parseCurvedArrow);
  const source = sourceOf(tapToSourceLocus(ALKENE_AND_OSMIUM_TETROXIDE, bond(3, 4), drawn, "pair"));
  const osmium: TappedPlace = { placeKind: "atom", mapNumber: 3 };
  expect(
    destinationText(tapToDestinationLocus(ALKENE_AND_OSMIUM_TETROXIDE, source, osmium, "pair")),
  ).toBe("lp Os3");
});
