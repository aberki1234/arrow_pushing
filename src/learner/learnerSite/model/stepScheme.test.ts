/** Tests for stepScheme.ts: fitting the reaction above the step canvas, and its start state. */
import { describe, expect, test } from "vitest";
import { exampleSessionReaction } from "../../../testSupport/exampleSessions.js";
import {
  STEP_SCHEME_LARGEST_STRUCTURE_SCALE,
  STEP_SCHEME_SMALLEST_STRUCTURE_SCALE,
  startSchemeStateOf,
  stepSchemeLayout,
} from "./stepScheme.js";

describe("stepSchemeLayout: one line", () => {
  test("with room to spare the structures are drawn at the largest scale, on one line", () => {
    expect(
      stepSchemeLayout({
        availableWidth: 1000,
        structuresWidth: 300,
        plusesWidth: 0,
        otherWidth: 150,
      }),
    ).toEqual({ structureScale: STEP_SCHEME_LARGEST_STRUCTURE_SCALE, wrapsBeforeArrow: false });
  });

  test("short of room the structures shrink to fill what the arrow leaves, on one line", () => {
    // 330 wide, the arrow and "?" take 90: 240 left for structures 300 wide at scale 1.
    expect(
      stepSchemeLayout({
        availableWidth: 330,
        structuresWidth: 300,
        plusesWidth: 0,
        otherWidth: 90,
      }),
    ).toEqual({ structureScale: 0.8, wrapsBeforeArrow: false });
  });
});

describe("stepSchemeLayout: the arrow on a second line", () => {
  test("when they would shrink too far beside the arrow, the arrow goes to a second line", () => {
    // Beside the arrow: (330 − 180) / 400 = 0.375. Alone on their line: 330 / 400 = 0.825.
    expect(
      stepSchemeLayout({
        availableWidth: 330,
        structuresWidth: 400,
        plusesWidth: 0,
        otherWidth: 180,
      }),
    ).toEqual({ structureScale: 0.825, wrapsBeforeArrow: true });
  });

  test("the + signs stay beside the structures, on one line or on their own line", () => {
    // Beside the arrow: (400 − 100 − 40) / 200 = 1.3. Alone: (300 − 40) / 400 = 0.65.
    expect(
      stepSchemeLayout({
        availableWidth: 400,
        structuresWidth: 200,
        plusesWidth: 40,
        otherWidth: 100,
      }),
    ).toEqual({ structureScale: 1.3, wrapsBeforeArrow: false });
    expect(
      stepSchemeLayout({
        availableWidth: 300,
        structuresWidth: 400,
        plusesWidth: 40,
        otherWidth: 100,
      }),
    ).toEqual({ structureScale: 0.65, wrapsBeforeArrow: true });
  });

  test("alone on their line, structures with room to spare still stop at the largest scale", () => {
    const layout = stepSchemeLayout({
      availableWidth: 500,
      structuresWidth: 200,
      plusesWidth: 0,
      otherWidth: 400,
    });
    expect(layout).toEqual({
      structureScale: STEP_SCHEME_LARGEST_STRUCTURE_SCALE,
      wrapsBeforeArrow: true,
    });
  });
});

describe("stepSchemeLayout: limits", () => {
  test("however narrow the screen, the structures never shrink below the smallest scale", () => {
    expect(
      stepSchemeLayout({
        availableWidth: 100,
        structuresWidth: 900,
        plusesWidth: 0,
        otherWidth: 50,
      }).structureScale,
    ).toBe(STEP_SCHEME_SMALLEST_STRUCTURE_SCALE);
  });

  test("before anything is measured, the structures are drawn at the largest scale", () => {
    expect(
      stepSchemeLayout({ availableWidth: 0, structuresWidth: 0, plusesWidth: 0, otherWidth: 0 }),
    ).toEqual({
      structureScale: STEP_SCHEME_LARGEST_STRUCTURE_SCALE,
      wrapsBeforeArrow: false,
    });
  });
});

describe("startSchemeStateOf", () => {
  test("gives the start state's mapped SMILES and coordinates", () => {
    const reaction = exampleSessionReaction("sn2-hydroxide-bromomethane");
    const start = reaction.stateIdToState.get(reaction.startStateId);
    expect(startSchemeStateOf(reaction)).toEqual({
      mappedSmiles: "[OH-:1].[CH3:2][Br:3].[Na+:4]",
      mapNumberToCoordinates: start?.displayFields.mapNumberToCoordinates,
    });
  });

  test("keeps the start state's wedges", () => {
    const reaction = exampleSessionReaction("sn2-2-bromobutane-inversion");
    expect(startSchemeStateOf(reaction).bondToWedgeStyle).toEqual({ "2-5": "wedge" });
  });
});
