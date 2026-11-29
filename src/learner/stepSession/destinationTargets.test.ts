/** Tests for destinationTargets.ts: the places a picked source can go, on example drawings. */
import { describe, expect, test } from "vitest";
import {
  type CurvedArrow,
  formatCurvedArrow,
  formatElectronLocus,
  parseCurvedArrow,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import { graphOf } from "../../core/attemptAssessment/preparedReaction.js";
import { reactionScale } from "../../drawing/moleculeDrawing/shared/drawingLayout.js";
import {
  type StateDisplayFields,
  type StateDrawing,
  drawState,
  drawnAtomOf,
} from "../../drawing/moleculeDrawing/state/stateDrawing.js";
import type { StateGraph } from "../../core/stateGraphs/stateGraph.js";
import { exampleSessionReaction } from "../../testSupport/exampleSessions.js";
import { turnOf } from "../../drawing/moleculeDrawing/state/curvedArrowGeometry.js";
import {
  type DestinationTarget,
  destinationTargets,
  nearestDestinationTarget,
} from "./destinationTargets.js";
import { type DestinationPick, type TappedPlace, tapToDestinationLocus } from "./arrowPicking.js";
import { newBondDestinations } from "./newBondDestinations.js";
import { stateGraphFromMappedSmiles } from "../../core/stateGraphs/mappedSmilesReading.js";

const EXAMPLE_SLUGS = [
  "sn2-hydroxide-bromomethane",
  "aldol-addition-base",
  "wittig-methylenation-cyclohexanone",
  "radical-bromination-methane",
];

function drawingOf(slug: string, stateId: string): { drawing: StateDrawing; graph: StateGraph } {
  const reaction = exampleSessionReaction(slug);
  const start = reaction.stateIdToState.get(reaction.startStateId);
  const state = reaction.stateIdToState.get(stateId);
  if (start === undefined || state === undefined) {
    throw new Error(`no state ${stateId}`);
  }
  const scale = reactionScale(
    graphOf(reaction.prepared, reaction.startStateId),
    start.displayFields.mapNumberToCoordinates,
  );
  const graph = graphOf(reaction.prepared, stateId);
  return { drawing: drawState(graph, state.displayFields, scale), graph };
}

/** The enolate's C3=C5 π bond picked, beside the second acetaldehyde. */
function enolateTargets(): { drawing: StateDrawing; targets: DestinationTarget[] } {
  const { drawing, graph } = drawingOf("aldol-addition-base", "enolate-and-aldehyde");
  const source = parseCurvedArrow("π C3-C5 -> lp C3").source;
  return {
    drawing,
    targets: destinationTargets(drawing, graph, {
      source,
      arrowType: "pair",
      drawnArrows: [],
      formingAtomChoice: null,
    }),
  };
}

const ids = (targets: readonly DestinationTarget[]): string[] =>
  targets.map((target) => target.target.pickTargetId);

describe("places", () => {
  test("atoms and bonds the picking rules accept, and no new bonds of their own", () => {
    const { targets } = enolateTargets();
    expect(ids(targets)).toContain("atom:6");
    // Every place is a drawn atom or bond: a new bond is only ever a preview's dashed line.
    expect(targets.every((target) => ["atom", "bond"].includes(target.target.targetKind))).toBe(
      true,
    );
    // O6 is bonded to C5: one meaning, the π bond C5=O6, with no new bond line.
    const oxygen = targets.find((target) => target.target.pickTargetId === "atom:6");
    expect(oxygen?.options.map((option) => formatElectronLocus(option.destination))).toEqual([
      "π C5-O6",
    ]);
    expect(oxygen?.options[0]?.newBondLine).toBeNull();
    expect(oxygen?.options[0]?.preview.pathData).toMatch(/^M /);
  });

  test("an atom either end could bond to is one place with both new bonds as options", () => {
    const { drawing, targets } = enolateTargets();
    const carbon = targets.find((target) => target.target.pickTargetId === "atom:9");
    expect(carbon?.options.map((option) => formatElectronLocus(option.destination))).toEqual([
      "σ C3-C9",
      "σ C5-C9",
    ]);
    // Each option's dashed line runs between its two atoms, trimmed clear of their labels.
    const line = carbon?.options[0]?.newBondLine;
    const c3 = drawnAtomOf(drawing, 3).point;
    const c9 = drawnAtomOf(drawing, 9).point;
    expect(line).not.toBeNull();
    expect(line?.start.x).toBeCloseTo(c3.x + 0.22 * (c9.x - c3.x));
    expect(line?.end.x).toBeCloseTo(c3.x + 0.78 * (c9.x - c3.x));
    expect(carbon?.choiceBadge).toBeNull();
  });

  test("a lone pair source has no choices: its atom is the one that bonds", () => {
    const { drawing, graph } = drawingOf("aldol-addition-base", "enolate-and-aldehyde");
    const source = parseCurvedArrow("lp O6 -> π C5-O6").source;
    const targets = destinationTargets(drawing, graph, {
      source,
      arrowType: "pair",
      drawnArrows: [],
      formingAtomChoice: null,
    });
    expect(targets.every((target) => target.options.length === 1)).toBe(true);
    expect(ids(targets)).toContain("atom:9");
  });
});

describe("asked which atom forms the bond", () => {
  function choicePlaces(): { drawing: StateDrawing; places: DestinationTarget[] } {
    const { drawing, graph } = drawingOf("aldol-addition-base", "enolate-and-aldehyde");
    const source = parseCurvedArrow("π C3-C5 -> lp C3").source;
    const pick = tapToDestinationLocus(graph, source, { placeKind: "atom", mapNumber: 9 }, "pair");
    if (pick.pickOutcome !== "formingAtomChoice") {
      throw new Error("expected C9 to ask which atom forms the bond");
    }
    const places = destinationTargets(drawing, graph, {
      source,
      arrowType: "pair",
      drawnArrows: [],
      formingAtomChoice: pick.formingAtomChoice,
    });
    return { drawing, places };
  }

  test("the places are the forming atoms, each with its one new bond and a badge", () => {
    const { places } = choicePlaces();
    expect(ids(places)).toEqual(["atom:3", "atom:5"]);
    expect(
      places.map((place) => [
        place.choiceBadge?.badgeText,
        place.choiceBadge?.accessibleName,
        place.options.map((option) => formatElectronLocus(option.destination)).join(),
      ]),
    ).toEqual([
      ["①", "① (C3) forms the bond", "σ C3-C9"],
      ["②", "② (C5) forms the bond", "σ C5-C9"],
    ]);
  });

  test("each badge sits beside its atom, on the side away from the other forming atom", () => {
    const { drawing, places } = choicePlaces();
    const c3 = drawnAtomOf(drawing, 3).point;
    const c5 = drawnAtomOf(drawing, 5).point;
    const badge = places[0]?.choiceBadge?.point ?? c3;
    // Clear of the atom's label (radius 16), and further from C5 than C3 is.
    expect(Math.hypot(badge.x - c3.x, badge.y - c3.y)).toBeGreaterThan(16);
    expect(Math.hypot(badge.x - c5.x, badge.y - c5.y)).toBeGreaterThan(
      Math.hypot(c3.x - c5.x, c3.y - c5.y),
    );
  });
});

describe("choice badges in a straight line (Br·, H–CH₃)", () => {
  test("the badge on H leaves the line, and the one on C clears its H₃ text", () => {
    const graph = stateGraphFromMappedSmiles("[Br:1].[H:2][CH3:3]");
    const mapNumberToCoordinates = { "1": [0, 0], "2": [1.6, 0], "3": [2.6, 0] } as const;
    const displayFields = { mapNumberToCoordinates } as unknown as StateDisplayFields;
    const drawing = drawState(graph, displayFields, reactionScale(graph, mapNumberToCoordinates));
    const source = parseCurvedArrow("σ H2-C3 ~> σ Br1-H2").source;
    const tapBromine: TappedPlace = { placeKind: "atom", mapNumber: 1 };
    const pick = tapToDestinationLocus(graph, source, tapBromine, "fishHook");
    if (pick.pickOutcome !== "formingAtomChoice") {
      throw new Error("expected Br1 to ask which atom forms the bond");
    }
    const places = destinationTargets(drawing, graph, {
      source,
      arrowType: "fishHook",
      drawnArrows: [],
      formingAtomChoice: pick.formingAtomChoice,
    });
    const hydrogen = drawnAtomOf(drawing, 2).point;
    const badge = places[0]?.choiceBadge?.point ?? hydrogen;
    // The atoms lie on y = 0: the badge must leave the line by more than its own radius (10).
    expect(Math.abs(badge.y - hydrogen.y)).toBeGreaterThan(10);
    // The badge on C3 goes to the right, where its label's H₃ is drawn, starting at the hydrogen
    // text point: about 16 px of text (two characters), then the badge's radius of 10 px.
    const methyl = drawnAtomOf(drawing, 3);
    const methylBadge = places[1]?.choiceBadge?.point ?? methyl.point;
    const hydrogenText = methyl.hydrogenTextPoint ?? methyl.point;
    expect(methyl.hydrogenTextAnchor).toBe("start");
    expect(methylBadge.x - hydrogenText.x).toBeGreaterThan(26);
  });
});

describe("the nearest place", () => {
  test("is measured to centres: an atom's point, a bond's midpoint", () => {
    const { drawing, targets } = enolateTargets();
    const c6 = drawnAtomOf(drawing, 6).point;
    expect(nearestDestinationTarget(targets, c6)?.target.pickTargetId).toBe("atom:6");
    const c9 = drawnAtomOf(drawing, 9).point;
    const nearC9 = { x: c9.x + 4, y: c9.y - 3 };
    expect(nearestDestinationTarget(targets, nearC9)?.target.pickTargetId).toBe("atom:9");
    expect(nearestDestinationTarget(targets, { x: 10_000, y: 10_000 })).toBeNull();
  });
});

describe("propene and HBr on its published layout (issue #23)", () => {
  /** The published reactants: the H of HBr drawn straight above the central carbon C2. */
  function propeneDrawing(): { drawing: StateDrawing; graph: StateGraph } {
    const graph = stateGraphFromMappedSmiles("[CH2:1]=[CH:2][CH3:3].[H:4][Br:5]");
    const mapNumberToCoordinates = {
      "1": [0, 0], "2": [1.3, 0.75], "3": [2.6, 0], "4": [1.06, 3.2], "5": [-0.24, 2.45],
    } as const; // prettier-ignore
    const displayFields = { mapNumberToCoordinates } as unknown as StateDisplayFields;
    const scale = reactionScale(graph, displayFields.mapNumberToCoordinates);
    return { drawing: drawState(graph, displayFields, scale), graph };
  }

  test("pointing at the H offers the bond from either carbon, the CH₂ end included", () => {
    const { drawing, graph } = propeneDrawing();
    const source = parseCurvedArrow("π C1-C2 -> σ C1-H4").source;
    const places = destinationTargets(drawing, graph, {
      source,
      arrowType: "pair",
      drawnArrows: [],
      formingAtomChoice: null,
    });
    const hydrogen = nearestDestinationTarget(places, drawnAtomOf(drawing, 4).point);
    expect(hydrogen?.target.pickTargetId).toBe("atom:4");
    expect(hydrogen?.options.map((option) => formatElectronLocus(option.destination))).toEqual([
      "σ C1-H4",
      "σ C2-H4",
    ]);
  });
});

/** Every ordering of `items`. */
function orderings<T>(items: readonly T[]): T[][] {
  if (items.length <= 1) {
    return [items.slice()];
  }
  return items.flatMap((item, index) =>
    orderings([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]),
  );
}

/**
 * The loci a learner can reach for one source: each place's single option, and for a place that
 * asks which atom forms the bond, each choice it leads to.
 */
function reachableDestinations(
  drawing: StateDrawing,
  graph: StateGraph,
  curvedArrow: CurvedArrow,
  drawnArrows: readonly CurvedArrow[],
): string[] {
  const arrowType = curvedArrow.electronsMoved === 2 ? "pair" : "fishHook";
  const picked = { source: curvedArrow.source, arrowType, drawnArrows } as const;
  const places = destinationTargets(drawing, graph, { ...picked, formingAtomChoice: null });
  return places.flatMap((place) => {
    if (place.options.length === 1) {
      return place.options.map((option) => formatElectronLocus(option.destination));
    }
    const pick: DestinationPick = tapToDestinationLocus(
      graph,
      curvedArrow.source,
      { placeKind: "atom", mapNumber: place.target.mapNumbers[0] ?? 0 },
      arrowType,
      drawnArrows,
    );
    if (pick.pickOutcome !== "formingAtomChoice") {
      throw new Error(`${place.target.pickTargetId} has options but asks nothing`);
    }
    return destinationTargets(drawing, graph, {
      ...picked,
      formingAtomChoice: pick.formingAtomChoice,
    }).flatMap((choice) => choice.options.map((option) => formatElectronLocus(option.destination)));
  });
}

describe("every authored arrow can be picked, in any order", () => {
  test.each(EXAMPLE_SLUGS)("%s", (slug) => {
    const reaction = exampleSessionReaction(slug);
    for (const step of reaction.steps) {
      const { drawing, graph } = drawingOf(slug, step.fromStateId);
      for (const order of orderings(step.canonicalArrows)) {
        const drawnArrows: CurvedArrow[] = [];
        for (const curvedArrow of order) {
          expect(
            reachableDestinations(drawing, graph, curvedArrow, drawnArrows),
            `${step.stepKey}: ${order.map(formatCurvedArrow).join("; ")}`,
          ).toContain(formatElectronLocus(curvedArrow.destination));
          drawnArrows.push(curvedArrow);
        }
      }
    }
  });
});

describe("a metal cation as an electrophile", () => {
  test("an alkene's π bond can take a new bond to Hg²⁺ (oxymercuration)", () => {
    const graph = stateGraphFromMappedSmiles("[CH2:1]=[CH2:2].[Hg+2:3]");
    const source = parseCurvedArrow("π C1-C2 -> σ C1-Hg3").source;
    expect(
      newBondDestinations(graph, source, []).map((locus) => formatElectronLocus(locus)),
    ).toContain("σ C1-Hg3");
  });
});

describe("a 1,2-shift onto a cation", () => {
  /** A secondary cation next to a C–H (3-methylbutan-2-ol after losing water), laid out by hand. */
  function shiftDrawing(): { drawing: StateDrawing; graph: StateGraph } {
    const graph = stateGraphFromMappedSmiles("[CH3:1][CH+:2][C:3]([H:9])([CH3:4])[CH3:6]");
    const mapNumberToCoordinates = {
      "1": [-2.6, 0.75], "2": [-1.3, 0], "3": [0, 0.75], "4": [1.3, 0], "6": [0, 2.25],
      "9": [-0.75, 1.8],
    } as const; // prettier-ignore
    const displayFields = { mapNumberToCoordinates } as unknown as StateDisplayFields;
    const scale = reactionScale(graph, displayFields.mapNumberToCoordinates);
    return { drawing: drawState(graph, displayFields, scale), graph };
  }

  test("pointing at the cation means the shift; the middle of the C–C bond means a π bond", () => {
    const { drawing, graph } = shiftDrawing();
    const source = parseCurvedArrow("σ C3-H9 -> σ C2-H9").source;
    const places = destinationTargets(drawing, graph, {
      source,
      arrowType: "pair",
      drawnArrows: [],
      formingAtomChoice: null,
    });
    const meaningAt = (point: { x: number; y: number }): string[] =>
      (nearestDestinationTarget(places, point)?.options ?? []).map((option) =>
        formatElectronLocus(option.destination),
      );
    const cation = drawnAtomOf(drawing, 2).point;
    expect(meaningAt(cation)).toEqual(["σ C2-H9"]);
    const c3 = drawnAtomOf(drawing, 3).point;
    expect(meaningAt({ x: (cation.x + c3.x) / 2, y: (cation.y + c3.y) / 2 })).toEqual(["π C2-C3"]);
  });
});

test("a preview turns the way the step's arrows turn when it is given one", () => {
  const { drawing, graph } = drawingOf("aldol-addition-base", "enolate-and-aldehyde");
  const source = parseCurvedArrow("π C3-C5 -> lp C3").source;
  for (const arrowTurn of ["clockwise", "anticlockwise"] as const) {
    const targets = destinationTargets(drawing, graph, {
      source,
      arrowType: "pair",
      drawnArrows: [],
      formingAtomChoice: null,
      arrowTurn,
    });
    const toOxygen = targets.find((target) => target.target.pickTargetId === "atom:6");
    expect(toOxygen?.options.map((option) => turnOf(option.preview))).toEqual([arrowTurn]);
  }
});
