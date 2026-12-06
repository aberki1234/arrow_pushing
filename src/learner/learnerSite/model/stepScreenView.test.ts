/** Tests for stepScreenView.ts on runs through the example reactions. */
import { describe, expect, it, test } from "vitest";
import { exampleSessionReaction } from "../../../testSupport/exampleSessions.js";
import type { TappedPlace } from "../../stepSession/arrowPicking.js";
import {
  type StepSession,
  checkArrows,
  checkStereo,
  clearArrows,
  continueToNextState,
  setQuestionCentreMark,
  showNextHint,
  startStepSession,
  tapPlace,
} from "../../stepSession/stepSession.js";
import type {
  PickTarget,
  PickTargetKind,
} from "../../../drawing/moleculeDrawing/state/stateDrawing.js";
import { stepArrowTurn } from "../../../drawing/moleculeDrawing/state/stepArrowTurn.js";
import { stepsLeaving } from "../../stepSession/sessionReaction.js";
import {
  arrowTurnOf,
  canvasInstruction,
  tappedPlaceOf,
  currentStateDrawing,
  drawingScaleOf,
  feedbackPanelText,
  ringedTargetsOf,
  stepActionBarResultLineOf,
  reactionContextOf,
  stepCounterText,
  stepTiles,
} from "./stepScreenView.js";

const atom = (mapNumber: number): TappedPlace => ({ placeKind: "atom", mapNumber });
const lonePair = (mapNumber: number): TappedPlace => ({ placeKind: "lonePair", mapNumber });
const bond = (first: number, second: number): TappedPlace => ({
  placeKind: "bond",
  mapNumbers: [first, second],
});

function aldolSession(): StepSession {
  return startStepSession(exampleSessionReaction("aldol-addition-base"));
}

/** The aldol's first step (enolate formation), checked. */
function aldolFirstStepChecked(session = aldolSession()): StepSession {
  const taps = [lonePair(1), atom(4), bond(3, 4), atom(5), bond(5, 6), atom(6)];
  return checkArrows(taps.reduce(tapPlace, session));
}

describe("tiles and counter", () => {
  test("at the start: the current tile then the steps ahead", () => {
    const tiles = stepTiles(aldolSession());
    expect(tiles.map((tile) => tile.stepTileKind)).toEqual(["current", "ahead", "ahead"]);
    expect(tiles.map((tile) => tile.tileText)).toEqual(["1", "2", "3"]);
    expect(stepCounterText(aldolSession())).toBe("Step 1 of 3");
  });

  test("a first-try step is ✓; one after a hint is ~", () => {
    const done = continueToNextState(continueToNextState(aldolFirstStepChecked()));
    expect(stepTiles(done).map((tile) => tile.tileText)).toEqual(["✓", "2", "3"]);
    expect(stepTiles(done)[0]?.accessibleName).toBe("Step 1: first try");
    expect(stepCounterText(done)).toBe("Step 2 of 3");
    const helped = aldolFirstStepChecked(showNextHint(aldolSession()));
    expect(stepTiles(helped).map((tile) => tile.stepTileKind)).toEqual([
      "helped",
      "ahead",
      "ahead",
    ]);
    expect(stepCounterText(helped)).toBe("Step 1 of 3");
  });
});

describe("the reaction context for the feedback form", () => {
  test("the reaction, its version, the run mode and the step being drawn", () => {
    const done = continueToNextState(continueToNextState(aldolFirstStepChecked()));
    expect(reactionContextOf(done)).toEqual({
      reactionSlug: "aldol-addition-base",
      versionNumber: done.reaction.reactionVersion,
      mode: "practice",
      stepNumber: 2,
      stepCount: 3,
    });
  });
});

describe("canvas instruction", () => {
  test("choose a source, then a destination", () => {
    expect(canvasInstruction(aldolSession())).toMatch(/source/);
    expect(canvasInstruction(tapPlace(aldolSession(), lonePair(1)))).toMatch(/go/);
  });

  test("while asking which atom forms the bond (issue #23)", () => {
    let session = continueToNextState(continueToNextState(aldolFirstStepChecked()));
    session = [bond(3, 5), atom(9)].reduce(tapPlace, session);
    expect(canvasInstruction(session)).toBe(
      "Which atom forms the new bond to C? Tap ① or ②. Esc cancels.",
    );
  });

  test("after a correct check, and during a change event", () => {
    const checked = aldolFirstStepChecked();
    expect(canvasInstruction(checked)).toMatch(/Next step/);
    expect(canvasInstruction(continueToNextState(checked))).toMatch(/Continue/);
  });
});

describe("feedback panel", () => {
  test("ready, then the result of a check with the step's explanation", () => {
    expect(feedbackPanelText(aldolSession()).heading).toBe("Ready");
    const checked = feedbackPanelText(aldolFirstStepChecked());
    expect(checked.heading).toBe("Correct");
    expect(checked.paragraphs.join(" ")).toMatch(/enolate/i);
  });

  test("a refused tap is explained", () => {
    const refused = feedbackPanelText(tapPlace(aldolSession(), atom(3)));
    expect(refused.feedbackTone).toBe("neutral");
    expect(refused.paragraphs[0]).toMatch(/lone pair/);
  });

  test("a change event shows its caption; the end shows the mechanism summary", () => {
    const event = feedbackPanelText(continueToNextState(aldolFirstStepChecked()));
    expect(event.heading).toBe("Something changes");
    const sn2 = startStepSession(exampleSessionReaction("sn2-hydroxide-bromomethane"));
    const sn2Done = continueToNextState(
      checkArrows([lonePair(1), atom(2), bond(2, 3), atom(3)].reduce(tapPlace, sn2)),
    );
    const complete = feedbackPanelText(sn2Done);
    expect(complete.heading).toBe("Mechanism complete");
    expect(complete.paragraphs[0]).toBe(sn2.reaction.mechanismSummary);
  });
});

describe("step action bar result line (issue #30)", () => {
  // The independent reference is the feedback panel: the line repeats its heading and first
  // paragraph, and stays empty only while the panel says "Ready".
  test("is empty before anything has happened in the step", () => {
    expect(stepActionBarResultLineOf(aldolSession())).toBeNull();
  });

  test("a correct check gives the panel's heading and first paragraph", () => {
    const checked = aldolFirstStepChecked();
    const panel = feedbackPanelText(checked);
    expect(stepActionBarResultLineOf(checked)).toEqual({
      feedbackTone: "good",
      heading: "Correct",
      firstParagraph: panel.paragraphs[0],
    });
  });

  test("a wrong check says what was wrong", () => {
    // O1's lone pair onto Br3 is not the step: the panel says so and the bar repeats it.
    const sn2 = startStepSession(exampleSessionReaction("sn2-hydroxide-bromomethane"));
    const wrong = checkArrows([lonePair(1), atom(3)].reduce(tapPlace, sn2));
    const result = stepActionBarResultLineOf(wrong);
    expect(result?.feedbackTone).toBe("wrong");
    expect(result?.heading).toBe(feedbackPanelText(wrong).heading);
    expect(result?.firstParagraph).toBe(feedbackPanelText(wrong).paragraphs[0]);
  });

  test("a refused tap is shown, so the learner sees it next to the drawing", () => {
    const refused = tapPlace(aldolSession(), atom(3));
    expect(stepActionBarResultLineOf(refused)?.heading).toBe("Hold on");
    expect(stepActionBarResultLineOf(refused)?.firstParagraph).toMatch(/lone pair/);
  });

  test("the end of the mechanism is shown", () => {
    const sn2 = startStepSession(exampleSessionReaction("sn2-hydroxide-bromomethane"));
    const sn2Done = continueToNextState(
      checkArrows([lonePair(1), atom(2), bond(2, 3), atom(3)].reduce(tapPlace, sn2)),
    );
    expect(stepActionBarResultLineOf(sn2Done)?.heading).toBe("Mechanism complete");
  });
});

test("the drawing uses one scale for the whole reaction", () => {
  const session = aldolSession();
  const scale = drawingScaleOf(session.reaction);
  expect(scale).toBeGreaterThan(0);
  const later = continueToNextState(continueToNextState(aldolFirstStepChecked(session)));
  expect(currentStateDrawing(later, scale).atoms.map((drawn) => drawn.mapNumber)).toContain(9);
});

describe("the way the step's arrows turn (issue #34)", () => {
  test("comes from the step's preferred arrows and stays while the learner draws", () => {
    const session = aldolSession();
    const scale = drawingScaleOf(session.reaction);
    const drawing = currentStateDrawing(session, scale);
    const [preferred] = stepsLeaving(session.reaction, session.currentStateId);
    const turn = arrowTurnOf(session, drawing);
    expect(turn).toBeDefined();
    expect(turn).toBe(stepArrowTurn(drawing, preferred?.canonicalArrows ?? []));
    const oneArrowDrawn = [lonePair(1), atom(4)].reduce(tapPlace, session);
    expect(oneArrowDrawn.drawnArrows).toHaveLength(1);
    expect(arrowTurnOf(oneArrowDrawn, drawing)).toBe(turn);
  });
});

describe("canvas helpers", () => {
  test("pick targets become tapped places", () => {
    const target = (targetKind: PickTargetKind, mapNumbers: number[]): PickTarget => ({
      pickTargetId: "x",
      targetKind,
      mapNumbers,
      center: { x: 0, y: 0 },
      radius: 1,
      accessibleName: "x",
    });
    expect(tappedPlaceOf(target("lonePair", [1]))).toEqual({ placeKind: "lonePair", mapNumber: 1 });
    expect(tappedPlaceOf(target("atom", [4]))).toEqual({ placeKind: "atom", mapNumber: 4 });
    expect(tappedPlaceOf(target("bond", [2, 3]))).toEqual({
      placeKind: "bond",
      mapNumbers: [2, 3],
    });
  });
});

describe("a missed step (daily)", () => {
  function sn2Missed(): StepSession {
    let session = startStepSession(exampleSessionReaction("sn2-hydroxide-bromomethane"), "daily");
    for (let attempt = 0; attempt < 3; attempt++) {
      session = checkArrows([lonePair(1), atom(3)].reduce(tapPlace, clearArrows(session)));
    }
    return session;
  }

  test("is a ✕ tile and says the arrows are revealed", () => {
    const missed = sn2Missed();
    expect(stepTiles(missed).map((tile) => [tile.stepTileKind, tile.tileText])).toEqual([
      ["missed", "✕"],
    ]);
    expect(stepTiles(missed)[0]?.accessibleName).toBe("Step 1: missed");
    expect(canvasInstruction(missed)).toMatch(/Next step/);
    const feedback = feedbackPanelText(missed);
    expect(feedback.feedbackTone).toBe("wrong");
    expect(feedback.heading).toBe("Out of attempts");
    expect(feedback.paragraphs.join(" ")).toMatch(/dashed/);
    expect(feedback.paragraphs.join(" ")).toMatch(/concerted/);
    expect(stepCounterText(missed)).toBe("Step 1 of 1");
  });
});

// ---- Stereo question (docs/stereo-question.md) ----
describe("during a stereo question", () => {
  const started = startStepSession(exampleSessionReaction("sn2-2-bromobutane-inversion"));
  const arrowsRight = checkArrows(
    [
      { placeKind: "lonePair", mapNumber: 1 },
      { placeKind: "atom", mapNumber: 2 },
      { placeKind: "bond", mapNumbers: [2, 3] },
      { placeKind: "atom", mapNumber: 3 },
    ].reduce((session, place) => tapPlace(session, place as TappedPlace), started),
  );
  it("asks for the stereochemistry, and the step is still the current one", () => {
    expect(canvasInstruction(arrowsRight)).toContain("highlighted");
    expect(feedbackPanelText(arrowsRight).heading).toBe("Arrows correct");
    expect(stepCounterText(arrowsRight)).toBe("Step 1 of 1");
    expect(stepTiles(arrowsRight).map((tile) => tile.stepTileKind)).toEqual(["current"]);
  });
  it("shows the last stereo answer's feedback", () => {
    const productMark = arrowsRight.reaction.prepared.stateIdToGraph
      .get("products")
      ?.mapNumberToTetrahedralMark?.get(2);
    const wrong = checkStereo(
      setQuestionCentreMark(arrowsRight, 2, productMark === "@" ? "@@" : "@"),
    );
    expect(feedbackPanelText(wrong).heading).toBe("Not this arrangement");
    const right = checkStereo(setQuestionCentreMark(wrong, 2, productMark ?? "@"));
    expect(feedbackPanelText(right)).toMatchObject({ feedbackTone: "good", heading: "Correct" });
  });
});

test("ringed targets: a ringed lone pair is one of its atom's, the one nearest a point", () => {
  const session = aldolSession();
  const drawing = currentStateDrawing(session, drawingScaleOf(session.reaction));
  const ids = (places: readonly TappedPlace[]): string[] =>
    ringedTargetsOf(drawing, places).map((target) => target.pickTargetId);
  const lonePairIds = drawing.pickTargets
    .filter((target) => target.targetKind === "lonePair" && target.mapNumbers[0] === 1)
    .map((target) => target.pickTargetId);
  expect(lonePairIds.length).toBeGreaterThan(1);
  expect(ids([lonePair(1)])).toEqual(lonePairIds.slice(0, 1));
  const lonePairTargets = drawing.pickTargets.filter((target) =>
    lonePairIds.includes(target.pickTargetId),
  );
  for (const target of lonePairTargets) {
    expect(ringedTargetsOf(drawing, [lonePair(1)], target.center)).toEqual([target]);
  }
  expect(ids([atom(4)])).toEqual(["atom:4"]);
  expect(ids([bond(4, 3)])).toEqual(["bond:3-4"]);
  expect(ids([])).toEqual([]);
});
