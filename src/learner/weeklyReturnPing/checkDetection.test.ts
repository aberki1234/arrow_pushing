/**
 * Tests for checkDetection.ts: which step-session moves are checks, on the example SN2 reaction
 * (lp O1 → σ O1–C2, σ C2–Br3 → lp Br3 is its one step). The reference is the rule in the module
 * docstring, which follows stepSession.ts: only an assessed check stores a new assessment.
 */
import { describe, expect, test } from "vitest";
import type { TappedPlace } from "../stepSession/arrowPicking.js";
import {
  type StepSession,
  checkArrows,
  continueToNextState,
  showNextHint,
  startStepSession,
  tapPlace,
} from "../stepSession/stepSession.js";
import { exampleSessionReaction } from "../../testSupport/exampleSessions.js";
import { sessionMadeCheck } from "./checkDetection.js";

const atom = (mapNumber: number): TappedPlace => ({ placeKind: "atom", mapNumber });
const lonePair = (mapNumber: number): TappedPlace => ({ placeKind: "lonePair", mapNumber });
const bond = (first: number, second: number): TappedPlace => ({
  placeKind: "bond",
  mapNumbers: [first, second],
});

function sn2Session(): StepSession {
  return startStepSession(exampleSessionReaction("sn2-hydroxide-bromomethane"), "practice");
}

function draw(session: StepSession, ...places: TappedPlace[]): StepSession {
  return places.reduce(tapPlace, session);
}

describe("moves that are checks", () => {
  test("a wrong arrow check", () => {
    const drawn = draw(sn2Session(), lonePair(1), atom(3));
    expect(sessionMadeCheck(drawn, checkArrows(drawn))).toBe(true);
  });

  test("a second wrong check of the same arrows", () => {
    const firstCheck = checkArrows(draw(sn2Session(), lonePair(1), atom(3)));
    expect(sessionMadeCheck(firstCheck, checkArrows(firstCheck))).toBe(true);
  });

  test("a correct arrow check", () => {
    const drawn = draw(sn2Session(), lonePair(1), atom(2), bond(2, 3), atom(3));
    expect(sessionMadeCheck(drawn, checkArrows(drawn))).toBe(true);
  });

  test("a stereo check (a new stereo assessment stored)", () => {
    const asked = sn2Session();
    const stereoChecked = {
      ...asked,
      lastStereoAssessment: { kind: "right" },
    } as unknown as StepSession;
    expect(sessionMadeCheck(asked, stereoChecked)).toBe(true);
  });
});

describe("moves that are not checks", () => {
  test("drawing an arrow", () => {
    const session = sn2Session();
    expect(sessionMadeCheck(session, draw(session, lonePair(1), atom(3)))).toBe(false);
  });

  test("a check with no arrows drawn", () => {
    const session = sn2Session();
    expect(sessionMadeCheck(session, checkArrows(session))).toBe(false);
  });

  test("showing a hint", () => {
    const session = sn2Session();
    expect(sessionMadeCheck(session, showNextHint(session))).toBe(false);
  });

  test("Next step after a correct check", () => {
    const correct = checkArrows(draw(sn2Session(), lonePair(1), atom(2), bond(2, 3), atom(3)));
    expect(sessionMadeCheck(correct, continueToNextState(correct))).toBe(false);
  });

  test("no move at all (the same session, as when a saved daily is resumed)", () => {
    const checked = checkArrows(draw(sn2Session(), lonePair(1), atom(3)));
    expect(sessionMadeCheck(checked, checked)).toBe(false);
  });
});
