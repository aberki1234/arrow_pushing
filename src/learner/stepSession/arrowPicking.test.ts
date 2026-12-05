/** Tests for arrowPicking.ts on states of the example reactions. */
import { describe, expect, test } from "vitest";
import {
  type ElectronLocus,
  formatElectronLocus,
  parseCurvedArrow,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import { stateGraphFromMappedSmiles } from "../../core/stateGraphs/mappedSmilesReading.js";
import {
  type ArrowType,
  type DestinationPick,
  type FormingAtomChoice,
  type SourcePick,
  type TappedPlace,
  chosenFormingAtom,
  electronsMovedBy,
  tapToDestinationLocus,
  tapToSourceLocus,
} from "./arrowPicking.js";
import { newBondDestinations } from "./newBondDestinations.js";

const SN2 = stateGraphFromMappedSmiles("[OH-:1].[CH3:2][Br:3]");
const ALDOL_START = stateGraphFromMappedSmiles("[H:2][O-:1].[H:4][CH2:3][CH:5]=[O:6]");
const ENOLATE_AND_ALDEHYDE = stateGraphFromMappedSmiles(
  "[H:2][O:1][H:4].[CH2:3]=[CH:5][O-:6].[CH3:8][CH:9]=[O:10]",
);
const RADICAL = stateGraphFromMappedSmiles("[Br:1].[H:2][CH3:3].[Br:4][Br:5]");
const PROPYL_CATION = stateGraphFromMappedSmiles("[CH3:1][CH:2]([H:5])[CH2+:3]");
const PROPYL_CHLORIDE = stateGraphFromMappedSmiles("[CH3:1][CH:2]([H:5])[CH2:3][Cl:4]");
const PROPYL_CATION_AND_WATER = stateGraphFromMappedSmiles("[CH3:1][CH:2]([H:5])[CH2+:3].[OH2:6]");
/** Propene and HBr (issue #23): the H can bond to either alkene carbon. */
const PROPENE_AND_HBR = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH3:3].[H:4][Br:5]");

const atom = (mapNumber: number): TappedPlace => ({ placeKind: "atom", mapNumber });
const lonePair = (mapNumber: number): TappedPlace => ({ placeKind: "lonePair", mapNumber });
const bond = (first: number, second: number): TappedPlace => ({
  placeKind: "bond",
  mapNumbers: [first, second],
});
const unpaired = (mapNumber: number): TappedPlace => ({ placeKind: "unpairedElectron", mapNumber });
function sourceText(pick: SourcePick): string {
  return pick.pickOutcome === "source" ? formatElectronLocus(pick.source) : "refused";
}

function destinationText(pick: DestinationPick): string {
  if (pick.pickOutcome === "destination") {
    return formatElectronLocus(pick.destination);
  }
  return pick.pickOutcome === "formingAtomChoice" ? "a choice" : "refused";
}

function choiceOf(pick: DestinationPick): FormingAtomChoice {
  if (pick.pickOutcome !== "formingAtomChoice") {
    throw new Error(`expected a forming atom choice, got ${destinationText(pick)}`);
  }
  return pick.formingAtomChoice;
}

function sourceOf(pick: SourcePick): ElectronLocus {
  if (pick.pickOutcome !== "source") {
    throw new Error(`expected a source, got ${pick.refusalMessage}`);
  }
  return pick.source;
}

test("electrons moved by each arrow type", () => {
  expect(electronsMovedBy("pair")).toBe(2);
  expect(electronsMovedBy("fishHook")).toBe(1);
});

describe("sources", () => {
  test("a lone pair, a single bond, an unpaired electron", () => {
    expect(sourceText(tapToSourceLocus(SN2, lonePair(1), [], "pair"))).toBe("lp O1");
    expect(sourceText(tapToSourceLocus(SN2, bond(2, 3), [], "pair"))).toBe("σ C2-Br3");
    expect(sourceText(tapToSourceLocus(RADICAL, unpaired(1), [], "fishHook"))).toBe("rad Br1");
  });

  test("a double bond gives π first, then σ once its π electrons are used", () => {
    const first = tapToSourceLocus(ENOLATE_AND_ALDEHYDE, bond(3, 5), [], "pair");
    expect(sourceText(first)).toBe("π C3-C5");
    const drawn = [parseCurvedArrow("π C3-C5 -> σ C3-C9")];
    expect(sourceText(tapToSourceLocus(ENOLATE_AND_ALDEHYDE, bond(3, 5), drawn, "pair"))).toBe(
      "σ C3-C5",
    );
  });

  test("fish-hooks take one electron at a time from a single bond", () => {
    const once = [parseCurvedArrow("σ H2-C3 ~> σ Br1-H2")];
    expect(sourceText(tapToSourceLocus(RADICAL, bond(2, 3), once, "fishHook"))).toBe("σ H2-C3");
    const twice = [...once, parseCurvedArrow("σ H2-C3 ~> rad C3")];
    const refused = tapToSourceLocus(RADICAL, bond(2, 3), twice, "fishHook");
    expect(refused.pickOutcome).toBe("refused");
  });

  test("an unpaired electron with a pair arrow, and an atom, are refused", () => {
    const pairFromRadical = tapToSourceLocus(RADICAL, unpaired(1), [], "pair");
    expect(pairFromRadical.pickOutcome).toBe("refused");
    expect(pairFromRadical.pickOutcome === "refused" && pairFromRadical.refusalMessage).toMatch(
      /fish-hook/,
    );
    expect(tapToSourceLocus(SN2, atom(2), [], "pair").pickOutcome).toBe("refused");
  });
});

describe("destinations from a lone pair", () => {
  const source = sourceOf(tapToSourceLocus(SN2, lonePair(1), [], "pair"));

  test("an unbonded atom makes a new σ bond; a lone pair tapped means its atom", () => {
    expect(destinationText(tapToDestinationLocus(SN2, source, atom(2), "pair"))).toBe("σ O1-C2");
    expect(destinationText(tapToDestinationLocus(SN2, source, lonePair(3), "pair"))).toBe(
      "σ O1-Br3",
    );
  });

  test("its own atom and a bond not touching it are refused", () => {
    expect(destinationText(tapToDestinationLocus(SN2, source, atom(1), "pair"))).toBe("refused");
    expect(destinationText(tapToDestinationLocus(SN2, source, bond(2, 3), "pair"))).toBe("refused");
  });

  test("a bonded atom or the bond to it gains a π bond", () => {
    const enolateOxygen = sourceOf(tapToSourceLocus(ENOLATE_AND_ALDEHYDE, lonePair(6), [], "pair"));
    expect(
      destinationText(tapToDestinationLocus(ENOLATE_AND_ALDEHYDE, enolateOxygen, atom(5), "pair")),
    ).toBe("π C5-O6");
    expect(
      destinationText(
        tapToDestinationLocus(ENOLATE_AND_ALDEHYDE, enolateOxygen, bond(5, 6), "pair"),
      ),
    ).toBe("π C5-O6");
  });
});

describe("destinations from a bond", () => {
  test("one of its own atoms: a lone pair, or the unpaired electron for a fish-hook", () => {
    const source = sourceOf(tapToSourceLocus(SN2, bond(2, 3), [], "pair"));
    expect(destinationText(tapToDestinationLocus(SN2, source, atom(3), "pair"))).toBe("lp Br3");
    const radicalSource = sourceOf(tapToSourceLocus(RADICAL, bond(2, 3), [], "fishHook"));
    expect(
      destinationText(tapToDestinationLocus(RADICAL, radicalSource, atom(3), "fishHook")),
    ).toBe("rad C3");
  });

  test("an atom bonded to exactly one of its atoms gains a π bond, with no menu", () => {
    const source = sourceOf(tapToSourceLocus(ALDOL_START, bond(3, 4), [], "pair"));
    expect(destinationText(tapToDestinationLocus(ALDOL_START, source, atom(5), "pair"))).toBe(
      "π C3-C5",
    );
  });
});

describe("possible new bonds from a bond source", () => {
  const newBonds = (
    graph: ReturnType<typeof stateGraphFromMappedSmiles>,
    sourceBond: [number, number],
    drawnArrowTexts: string[] = [],
  ): string[] => {
    const drawnArrows = drawnArrowTexts.map(parseCurvedArrow);
    const source = sourceOf(tapToSourceLocus(graph, bond(...sourceBond), drawnArrows, "pair"));
    return newBondDestinations(graph, source, drawnArrows).map(formatElectronLocus);
  };

  test("to an atom of another molecule that can take a bond", () => {
    const dielsAlder = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH:3]=[CH2:4].[CH2:5]=[CH2:6]");
    expect(newBonds(dielsAlder, [1, 2])).toEqual(["σ C1-C5", "σ C1-C6", "σ C2-C5", "σ C2-C6"]);
    // The acylium carbon has π bonds to give up; its methyl carbon has nothing to give up.
    const acylium = stateGraphFromMappedSmiles("[CH3:1][C:2]#[O+:3].[CH2:4]=[CH2:5]");
    expect(newBonds(acylium, [4, 5])).toEqual(["σ C2-C4", "σ C2-C5", "σ O3-C4", "σ O3-C5"]);
    // An H on oxygen can be passed across; an H on carbon, or water's oxygen itself, cannot.
    const enolateAndWater = stateGraphFromMappedSmiles(
      "[CH2:1]=[CH:2][O-:3].[H:4][O:5][H:6].[CH4:7]",
    );
    expect(newBonds(enolateAndWater, [1, 2])).toEqual(["σ C1-H4", "σ C1-H6", "σ C2-H4", "σ C2-H6"]);
    // A carbon bonded to a leaving group can take a bond (SN2 by a π bond).
    const alkeneAndBromomethane = stateGraphFromMappedSmiles("[CH2:1]=[CH2:2].[CH3:3][Br:4]");
    expect(newBonds(alkeneAndBromomethane, [1, 2])).toEqual(["σ C1-C3", "σ C2-C3"]);
  });

  test("within a molecule: 1,2-shifts onto an electron-poor atom; rings from 4 bonds", () => {
    expect(newBonds(PROPYL_CATION, [2, 5])).toEqual(["σ C3-H5"]);
    // Onto a carbon losing its leaving group: offered before or after the C–Cl break is drawn.
    expect(newBonds(PROPYL_CHLORIDE, [2, 5])).toEqual(["σ C3-H5"]);
    expect(newBonds(PROPYL_CHLORIDE, [2, 5], ["σ C3-Cl4 -> lp Cl4"])).toEqual(["σ C3-H5"]);
    const hexadiene = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH2:3][CH2:4][CH:5]=[CH2:6]");
    // C1–C5 and C2–C6 are 4 bonds apart and C1–C6 5; C2–C5 (3 bonds) and C2–C4 (2, not
    // electron-poor) are left out.
    expect(newBonds(hexadiene, [1, 2])).toEqual(["σ C1-C5", "σ C1-C6", "σ C2-C6"]);
  });

  test("no 1,2-shift of an H a base is already taking", () => {
    expect(newBonds(PROPYL_CATION_AND_WATER, [2, 5], ["lp O6 -> σ O6-H5"])).toEqual([]);
  });
});

describe("a three-membered ring closure from a bond source", () => {
  const newBonds = (
    graph: ReturnType<typeof stateGraphFromMappedSmiles>,
    sourceBond: [number, number],
  ): string[] => {
    const source = sourceOf(tapToSourceLocus(graph, bond(...sourceBond), [], "pair"));
    return newBondDestinations(graph, source, []).map(formatElectronLocus);
  };

  test("onto an atom losing a leaving group outside the ring (epoxide, Darzens)", () => {
    // Weitz–Scheffer: the enolate's π C1–C2 bond closes onto O5 as t-BuO⁻ (O6) leaves.
    const peroxyEnolate = stateGraphFromMappedSmiles(
      "[O-:3][C:1]([CH3:9])=[CH:2][CH:4]([CH3:10])[O:5][O:6][CH3:7]",
    );
    expect(newBonds(peroxyEnolate, [1, 2])).toContain("σ C2-O5");
    // Not without the leaving group: an ether oxygen two bonds away is not offered.
    const etherEnolate = stateGraphFromMappedSmiles(
      "[O-:3][C:1]([CH3:9])=[CH:2][CH:4]([CH3:10])[O:5][CH3:7]",
    );
    expect(newBonds(etherEnolate, [1, 2])).not.toContain("σ C2-O5");
  });
});

describe("an electrocyclic closure into a four-membered ring", () => {
  const newBonds = (
    graph: ReturnType<typeof stateGraphFromMappedSmiles>,
    sourceBond: [number, number],
  ): string[] => {
    const source = sourceOf(tapToSourceLocus(graph, bond(...sourceBond), [], "pair"));
    return newBondDestinations(graph, source, []).map(formatElectronLocus);
  };

  test("the ends of a conjugated triene three bonds apart may bond (6π)", () => {
    // A cyclooctatriene's 6π closure to bicyclo[4.2.0]octadiene (C1 and C6 are three bonds apart
    // through C7 and C8): the endiandric acid cascade.
    const cyclooctatriene = stateGraphFromMappedSmiles(
      "[CH:1]1=[CH:2][CH:3]=[CH:4][CH:5]=[CH:6][CH2:7][CH2:8]1",
    );
    expect(newBonds(cyclooctatriene, [1, 2])).toContain("σ C1-C6");
  });

  test("not from a σ bond, across a break in the conjugation, or for a diene (4π)", () => {
    const butadiene = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH:3]=[CH2:4]");
    expect(newBonds(butadiene, [1, 2])).not.toContain("σ C1-C4");
    const cyclooctatriene = stateGraphFromMappedSmiles(
      "[CH:1]1=[CH:2][CH:3]=[CH:4][CH:5]=[CH:6][CH2:7][CH2:8]1",
    );
    expect(newBonds(cyclooctatriene, [1, 8])).not.toContain("σ C1-C6");
    // Hexa-1,5-diene: C2 and C5 are three bonds apart, but C3–C4 breaks the conjugation.
    const hexadiene = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH2:3][CH2:4][CH:5]=[CH2:6]");
    expect(newBonds(hexadiene, [1, 2])).not.toContain("σ C2-C5");
  });
});

describe("a d-block metal (docs/transition-metals.md)", () => {
  const cuprateAndAcetate = stateGraphFromMappedSmiles(
    "[CH3:1][Cu-:2][CH3:3].[CH3:5][CH:6]=[CH:7][CH2:8][O:9][C:10](=[O:11])[CH3:12]",
  );
  const copperThree = stateGraphFromMappedSmiles(
    "[CH3:1][Cu:2]([CH3:3])[CH:6]([CH3:5])[CH:7]=[CH2:8]",
  );
  const newBonds = (sourceBond: [number, number], drawn: string[] = []): string[] => {
    const drawnArrows = drawn.map(parseCurvedArrow);
    const source = sourceOf(
      tapToSourceLocus(copperThree, bond(...sourceBond), drawnArrows, "pair"),
    );
    return newBondDestinations(copperThree, source, drawnArrows).map(formatElectronLocus);
  };

  test("a tap on the metal starts an arrow from its d electrons", () => {
    const source = sourceOf(tapToSourceLocus(cuprateAndAcetate, atom(2), [], "pair"));
    expect(formatElectronLocus(source)).toBe("lp Cu2");
    // Oxidative addition: the d electrons form a bond to the alkene's far carbon.
    expect(destinationText(tapToDestinationLocus(cuprateAndAcetate, source, atom(6), "pair"))).toBe(
      "σ Cu2-C6",
    );
  });

  test("reductive elimination: two carbons on the metal can bond, in either order", () => {
    expect(newBonds([1, 2])).toContain("σ C1-C6");
    expect(newBonds([1, 2], ["σ Cu2-C6 -> lp Cu2"])).toContain("σ C1-C6");
  });
});

describe("possible new bonds, whatever the order", () => {
  const newBonds = (
    graph: ReturnType<typeof stateGraphFromMappedSmiles>,
    sourceBond: [number, number],
    drawnArrowTexts: string[] = [],
  ): string[] => {
    const drawnArrows = drawnArrowTexts.map(parseCurvedArrow);
    const source = sourceOf(tapToSourceLocus(graph, bond(...sourceBond), drawnArrows, "pair"));
    return newBondDestinations(graph, source, drawnArrows).map(formatElectronLocus);
  };

  test("do not depend on the order the arrows are drawn in", () => {
    // Epoxidation: after the π bond has bonded to the peroxide oxygen, the O–H pair can still
    // form the second C–O bond to that same oxygen.
    const peracid = stateGraphFromMappedSmiles("[CH2:1]=[CH2:2].[O:7]=[CH:8][O:9][O:10][H:11]");
    expect(newBonds(peracid, [10, 11], ["π C1-C2 -> σ C1-O10"])).toContain("σ C2-O10");
    // A shift onto an oxygen whose O–O bond has not been drawn breaking yet (borane oxidation).
    const boratePeroxide = stateGraphFromMappedSmiles("[CH3:1][B-:4]([CH3:2])([CH3:3])[O:5][OH:6]");
    expect(newBonds(boratePeroxide, [1, 4])).toContain("σ C1-O5");
  });

  test("an acidic H on carbon can take a bond; a plain C–H cannot", () => {
    const ylideFormation = stateGraphFromMappedSmiles(
      "[Li:4][CH3:5].[H:3][CH2:2][P+:1]([CH3:6])([CH3:7])[CH3:8]",
    );
    expect(newBonds(ylideFormation, [4, 5])).toContain("σ H3-C5");
    const propane = stateGraphFromMappedSmiles("[Li:4][CH3:5].[H:3][CH2:2][CH3:6]");
    expect(newBonds(propane, [4, 5])).not.toContain("σ H3-C5");
  });

  test("a hydride on boron or aluminium can take a bond from a π bond", () => {
    // Hydroboration drawn from the π bond: after B–H → C2–B, the C1=C2 π bond goes to the H
    // that leaves boron (the learner's order on the live site, before this was offered).
    const alkeneAndBorane = stateGraphFromMappedSmiles("[CH3:3][CH:1]=[CH2:2].[H:9][BH2:8]");
    expect(newBonds(alkeneAndBorane, [1, 2], ["σ B8-H9 -> σ C2-B8"])).toContain("σ C1-H9");
    const alkeneAndAlane = stateGraphFromMappedSmiles("[CH2:1]=[CH2:2].[H:4][AlH2:3]");
    expect(newBonds(alkeneAndAlane, [1, 2])).toEqual([
      "σ C1-Al3",
      "σ C1-H4",
      "σ C2-Al3",
      "σ C2-H4",
    ]);
  });

  test("a lone pair has none: tapping the atom is enough", () => {
    const source = sourceOf(tapToSourceLocus(SN2, lonePair(1), [], "pair"));
    expect(newBondDestinations(SN2, source, [])).toEqual([]);
  });
});

describe("possible new bonds: shifts onto an atom losing N₂", () => {
  const newBonds = (
    graph: ReturnType<typeof stateGraphFromMappedSmiles>,
    sourceBond: [number, number],
    drawnArrowTexts: string[] = [],
  ): string[] => {
    const drawnArrows = drawnArrowTexts.map(parseCurvedArrow);
    const source = sourceOf(tapToSourceLocus(graph, bond(...sourceBond), drawnArrows, "pair"));
    return newBondDestinations(graph, source, drawnArrows).map(formatElectronLocus);
  };

  test("a 1,2-shift onto an atom losing N₂ is offered before or after N₂ is drawn leaving", () => {
    // The published Curtius, Tiffeneau–Demjanov and Wolff steps: the migrating bond is drawn
    // first, while the target is still bonded to N⁺≡N (docs/SPEC.md: arrow order never matters).
    const acylAzide = stateGraphFromMappedSmiles("[O:2]=[C:1]([N-:3][N+:4]#[N:5])[CH3:6]");
    expect(newBonds(acylAzide, [1, 6])).toContain("σ N3-C6");
    expect(newBonds(acylAzide, [1, 6], ["σ N3-N4 -> lp N4"])).toContain("σ N3-C6");
    const diazonium = stateGraphFromMappedSmiles(
      "[OH:1][C:2]1([CH2:8][N+:9]#[N:10])[CH2:3][CH2:4][CH2:5]1",
    );
    expect(newBonds(diazonium, [2, 3])).toContain("σ C3-C8");
    const diazoketone = stateGraphFromMappedSmiles("[O:1]=[C:2]([CH-:3][N+:4]#[N:5])[CH3:21]");
    expect(newBonds(diazoketone, [2, 21])).toContain("σ C3-C21");
  });

  test("a single N–N bond with no N≡N to leave as is no shift target", () => {
    // A hydrazine nitrogen keeps its partner: nothing leaves, so no shift is offered onto it.
    const hydrazide = stateGraphFromMappedSmiles("[O:2]=[C:1]([NH:3][NH2:4])[CH3:6]");
    expect(newBonds(hydrazide, [1, 6])).not.toContain("σ N3-C6");
  });
});

describe("destinations from a bond, continued", () => {
  test("an atom a 1,2-shift lands on means the shift, by tap, keyboard or pointer alike", () => {
    // The cation: σ C2–H5 then C3 is the hydride shift (the π bond is the C2–C3 bond itself).
    const source = sourceOf(tapToSourceLocus(PROPYL_CATION, bond(2, 5), [], "pair"));
    expect(destinationText(tapToDestinationLocus(PROPYL_CATION, source, atom(3), "pair"))).toBe(
      "σ C3-H5",
    );
    expect(destinationText(tapToDestinationLocus(PROPYL_CATION, source, bond(2, 3), "pair"))).toBe(
      "π C2-C3",
    );
  });
});

describe("what an atom or a new bond means", () => {
  test("a carbonyl carbon is no shift target: σ C–H then the C=O carbon is a C=C π bond", () => {
    // Enolate formation with the C–H arrow drawn first (the base arrow not yet drawn).
    const source = sourceOf(tapToSourceLocus(ALDOL_START, bond(3, 4), [], "pair"));
    expect(destinationText(tapToDestinationLocus(ALDOL_START, source, atom(5), "pair"))).toBe(
      "π C3-C5",
    );
  });

  test("an atom bonded to neither end means a new bond to it, or is refused", () => {
    // The aldehyde carbon C9 could bond to either end of the enolate's C3=C5: the learner chooses.
    const source = sourceOf(tapToSourceLocus(ENOLATE_AND_ALDEHYDE, bond(3, 5), [], "pair"));
    const choice = choiceOf(tapToDestinationLocus(ENOLATE_AND_ALDEHYDE, source, atom(9), "pair"));
    expect(choice.options.map((option) => formatElectronLocus(option.destination))).toEqual([
      "σ C3-C9",
      "σ C5-C9",
    ]);
    // C3 and the methyl carbon C8 cannot bond (the methyl has nothing to give up).
    const refusal = tapToDestinationLocus(ENOLATE_AND_ALDEHYDE, source, atom(8), "pair");
    expect(destinationText(refusal)).toBe("refused");
    expect(refusal.pickOutcome === "refused" ? refusal.refusalMessage : "").toContain(
      "cannot form a bond",
    );
  });
});

describe("which atom forms the bond (issue #23)", () => {
  /** π C1=C2 of propene picked, the H of HBr tapped. */
  function propeneChoice(): FormingAtomChoice {
    const source = sourceOf(tapToSourceLocus(PROPENE_AND_HBR, bond(1, 2), [], "pair"));
    return choiceOf(tapToDestinationLocus(PROPENE_AND_HBR, source, atom(4), "pair"));
  }

  test("an atom either end of the source bond could bond to asks which atom forms the bond", () => {
    const choice = propeneChoice();
    expect(choice.targetMapNumber).toBe(4);
    // In the order of the source's atoms, so the badges ① ② follow the map numbers.
    expect(
      choice.options.map((option) => [
        option.formingMapNumber,
        formatElectronLocus(option.destination),
      ]),
    ).toEqual([
      [1, "σ C1-H4"],
      [2, "σ C2-H4"],
    ]);
  });

  test("tapping a forming atom chooses its new bond; any other place is no choice", () => {
    const choice = propeneChoice();
    const chosen = (tapped: TappedPlace): string => {
      const destination = chosenFormingAtom(choice, tapped);
      return destination === null ? "no choice" : formatElectronLocus(destination);
    };
    expect(chosen(atom(1))).toBe("σ C1-H4");
    expect(chosen(atom(2))).toBe("σ C2-H4");
    // A lone pair on a forming atom counts as its atom, as for any destination.
    expect(chosen(lonePair(2))).toBe("σ C2-H4");
    expect(chosen(atom(3))).toBe("no choice");
    expect(chosen(bond(1, 2))).toBe("no choice");
  });

  test("a fish-hook from a σ bond to a radical asks too: Sn–H to a carbon radical", () => {
    const tinHydrideAndRadical = stateGraphFromMappedSmiles("[CH3:1][CH2:2].[SnH3:3][H:4]");
    const source = sourceOf(tapToSourceLocus(tinHydrideAndRadical, bond(3, 4), [], "fishHook"));
    const choice = choiceOf(
      tapToDestinationLocus(tinHydrideAndRadical, source, atom(2), "fishHook"),
    );
    expect(choice.options.map((option) => formatElectronLocus(option.destination))).toEqual([
      "σ C2-Sn3",
      "σ C2-H4",
    ]);
  });
});

describe("atoms that never ask which atom forms the bond", () => {
  test("an atom bonded to one end keeps one meaning: the π bond, or the 1,2-shift onto it", () => {
    const enolate = sourceOf(tapToSourceLocus(ALDOL_START, bond(3, 4), [], "pair"));
    expect(destinationText(tapToDestinationLocus(ALDOL_START, enolate, atom(5), "pair"))).toBe(
      "π C3-C5",
    );
    const hydride = sourceOf(tapToSourceLocus(PROPYL_CATION, bond(2, 5), [], "pair"));
    expect(destinationText(tapToDestinationLocus(PROPYL_CATION, hydride, atom(3), "pair"))).toBe(
      "σ C3-H5",
    );
  });

  test("a lone pair source never asks: its atom is the one that bonds", () => {
    const source = sourceOf(tapToSourceLocus(SN2, lonePair(1), [], "pair"));
    expect(destinationText(tapToDestinationLocus(SN2, source, atom(2), "pair"))).toBe("σ O1-C2");
  });
});

describe("destinations: bonds and fish-hooks", () => {
  test("a bond sharing one atom gains a π bond; itself and unrelated bonds are refused", () => {
    const source = sourceOf(tapToSourceLocus(ALDOL_START, bond(3, 4), [], "pair"));
    expect(destinationText(tapToDestinationLocus(ALDOL_START, source, bond(3, 5), "pair"))).toBe(
      "π C3-C5",
    );
    expect(destinationText(tapToDestinationLocus(ALDOL_START, source, bond(3, 4), "pair"))).toBe(
      "refused",
    );
    expect(destinationText(tapToDestinationLocus(ALDOL_START, source, bond(5, 6), "pair"))).toBe(
      "refused",
    );
  });

  test("an unpaired electron's fish-hook to an unbonded atom makes a new σ bond", () => {
    const arrowType: ArrowType = "fishHook";
    const source = sourceOf(tapToSourceLocus(RADICAL, unpaired(1), [], arrowType));
    expect(destinationText(tapToDestinationLocus(RADICAL, source, atom(2), arrowType))).toBe(
      "σ Br1-H2",
    );
  });
});
