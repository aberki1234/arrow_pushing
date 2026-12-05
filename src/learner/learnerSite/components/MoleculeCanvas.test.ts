// @vitest-environment jsdom
/**
 * Component test for MoleculeCanvas.svelte's destinations (docs/SPEC.md §3, item 10g and issue
 * #23): with a source picked, atoms and bonds are the places, and no new bond is drawn until the
 * learner is asked which atom forms one. Then the forming atoms carry badges ① ②, reachable by
 * keyboard, and each candidate new bond is drawn dashed. Clicks are picked from the element
 * clicked (jsdom has no layout to measure the pointer against).
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { type PickTarget, drawState } from "../../../drawing/moleculeDrawing/state/stateDrawing.js";
import { stateGraphFromMappedSmiles } from "../../../core/stateGraphs/mappedSmilesReading.js";
import type { TappedPlace } from "../../stepSession/arrowPicking.js";
import {
  checkArrows,
  continueToNextState,
  startStepSession,
  tapPlace,
} from "../../stepSession/stepSession.js";
import { exampleSessionReaction } from "../../../testSupport/exampleSessions.js";
import MoleculeCanvas from "./MoleculeCanvas.svelte";
import { currentStateDrawing, destinationsOf, drawingScaleOf } from "../model/stepScreenView.js";

const atom = (mapNumber: number): TappedPlace => ({ placeKind: "atom", mapNumber });
const lonePair = (mapNumber: number): TappedPlace => ({ placeKind: "lonePair", mapNumber });
const bond = (first: number, second: number): TappedPlace => ({
  placeKind: "bond",
  mapNumbers: [first, second],
});

/** The aldol's C–C bond step with the C3=C5 π bond picked, after `moreTaps`. */
function renderAldolWithSource(...moreTaps: TappedPlace[]): PickTarget[] {
  let session = startStepSession(exampleSessionReaction("aldol-addition-base"));
  const firstStep = [lonePair(1), atom(4), bond(3, 4), atom(5), bond(5, 6), atom(6)];
  session = continueToNextState(
    continueToNextState(checkArrows(firstStep.reduce(tapPlace, session))),
  );
  session = [bond(3, 5), ...moreTaps].reduce(tapPlace, session);
  const drawing = currentStateDrawing(session, drawingScaleOf(session.reaction));
  const picked: PickTarget[] = [];
  render(MoleculeCanvas, {
    props: {
      drawing,
      arrows: [],
      interactive: true,
      selectedTargetId: "bond:3-5",
      destinations: destinationsOf(session, drawing),
      onPick: (target: PickTarget) => {
        picked.push(target);
      },
    },
  });
  return picked;
}

test("with a source picked, no new bond is drawn or offered, even after a touch", async () => {
  renderAldolWithSource();
  expect(screen.queryByRole("button", { name: /new bond/ })).toBeNull();
  await fireEvent.pointerDown(screen.getByRole("group"), { pointerType: "touch" });
  expect(document.querySelectorAll(".new-bond-line")).toHaveLength(0);
});

test("asked which atom forms the bond, each forming atom has a badge to press", async () => {
  // C9 tapped: C3 or C5 of the enolate could bond to it.
  const picked = renderAldolWithSource(atom(9));
  const first = screen.getByRole("button", { name: "① (C3) forms the bond" });
  screen.getByRole("button", { name: "② (C5) forms the bond" });
  // Both candidate bonds are drawn dashed, so the learner sees what ① and ② mean.
  expect(document.querySelectorAll(".new-bond-line")).toHaveLength(2);
  await fireEvent.keyDown(first, { key: "Enter" });
  expect(picked.map((target) => target.pickTargetId)).toEqual(["atom:3"]);
});

test("a click on a badge picks its atom", async () => {
  const picked = renderAldolWithSource(atom(9));
  await fireEvent.click(screen.getByRole("button", { name: "② (C5) forms the bond" }));
  expect(picked.map((target) => target.pickTargetId)).toEqual(["atom:5"]);
});

test("a click on a destination finishes the arrow and never also starts the next", async () => {
  let session = startStepSession(exampleSessionReaction("aldol-addition-base"));
  session = tapPlace(session, lonePair(1));
  const drawing = currentStateDrawing(session, drawingScaleOf(session.reaction));
  const picked: string[] = [];
  const rendered = render(MoleculeCanvas, {
    props: {
      drawing,
      arrows: [],
      interactive: true,
      selectedTargetId: null,
      destinations: destinationsOf(session, drawing),
      onPick: (target: PickTarget) => {
        picked.push(target.pickTargetId);
        // As the step screen does: the arrow is drawn, so no source is picked any more.
        void rendered.rerender({ destinations: null });
      },
    },
  });
  const h4 = screen.getByRole("button", { name: "H4" });
  await fireEvent.click(h4);
  expect(picked).toEqual(["atom:4"]);
});

test("a d-block metal shows its d count in a chip in place of dots", () => {
  const graph = stateGraphFromMappedSmiles("[CH3:1][Cu-:2][CH3:3]");
  const coordinates = { "1": [-1.5, 0], "2": [0, 0], "3": [1.5, 0] };
  render(MoleculeCanvas, {
    props: {
      drawing: drawState(graph, { mapNumberToCoordinates: coordinates }, 40),
      arrows: [],
      interactive: false,
      selectedTargetId: null,
      destinations: null,
      onPick: () => undefined,
    },
  });
  expect(screen.getByText("d¹⁰")).toBeTruthy();
  // The oxidation state is not written again beside the metal (the owner, 2026-12-05).
  expect(screen.queryByText("Cu(I)")).toBeNull();
});
