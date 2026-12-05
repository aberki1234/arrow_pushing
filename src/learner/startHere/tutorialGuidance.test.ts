/** Tests for tutorialGuidance.ts, on the live tutorial reaction (SPEC §5, "Start here"). */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, test } from "vitest";
import { asReactionFile } from "../../testSupport/exampleReactionFiles.js";
import { type SessionReaction, readSessionReaction } from "../stepSession/sessionReaction.js";
import { checkArrows, startStepSession } from "../stepSession/stepSession.js";
import type { TappedPlace } from "../stepSession/arrowPicking.js";
import {
  type TutorialGuidance,
  ringLate,
  startTutorialGuidance,
  tapInTutorial,
  tutorialCoach,
  tutorialStage,
} from "./tutorialGuidance.js";

const TUTORIAL_SLUG = "hydroxide-and-hydronium";

function tutorialReaction(): SessionReaction {
  const folder = `content/published/${TUTORIAL_SLUG}`;
  const latest = Math.max(...readdirSync(folder).map((name) => Number.parseInt(name, 10)));
  const text = readFileSync(`${folder}/${String(latest)}.json`, "utf8");
  return readSessionReaction(asReactionFile(JSON.parse(text)));
}

function started(): TutorialGuidance {
  return startTutorialGuidance(startStepSession(tutorialReaction()));
}

// Map numbers of the tutorial: O1 of hydroxide, H3 and O4 of hydronium.
const O_MINUS_LONE_PAIR: TappedPlace = { placeKind: "lonePair", mapNumber: 1 };
const ATTACKED_H: TappedPlace = { placeKind: "atom", mapNumber: 3 };
const BREAKING_BOND: TappedPlace = { placeKind: "bond", mapNumbers: [3, 4] };
const HYDRONIUM_O: TappedPlace = { placeKind: "atom", mapNumber: 4 };

function taps(guidance: TutorialGuidance, places: readonly TappedPlace[]): TutorialGuidance {
  return places.reduce(tapInTutorial, guidance);
}

test("the coach's words are written for the tutorial content/startHere.json names", () => {
  const startHere = JSON.parse(readFileSync("content/startHere.json", "utf8")) as {
    tutorialReactionSlug: string;
  };
  expect(startHere.tutorialReactionSlug).toBe(TUTORIAL_SLUG);
});

describe("arrow 1 is guided", () => {
  test("it starts by ringing the O⁻'s lone pairs", () => {
    const guidance = started();
    expect(tutorialStage(guidance)).toBe("guidedSource");
    expect(tutorialCoach(guidance)).toEqual({
      coachText:
        "Arrows start where the electrons are. Tap a lone pair on the O⁻: the glowing pair of " +
        "dots, or any other pair on it.",
      isRefusal: false,
      ringedPlaces: [O_MINUS_LONE_PAIR],
      ringedLonePairArrow: {
        source: { locusKind: "lonePair", atoms: [{ element: "O", mapNumber: 1 }] },
        destination: {
          locusKind: "sigmaBond",
          atoms: [
            { element: "O", mapNumber: 1 },
            { element: "H", mapNumber: 3 },
          ],
        },
        electronsMoved: 2,
      },
      checkPulses: false,
    });
  });

  test("a tap on an atom or a bond is refused: arrows start at electrons", () => {
    const guidance = tapInTutorial(started(), HYDRONIUM_O);
    expect(guidance.session.pendingSource).toBeNull();
    expect(tutorialCoach(guidance)).toMatchObject({
      coachText: "Not that one: arrows start at electrons. Tap the glowing lone pair on the O⁻.",
      isRefusal: true,
      ringedPlaces: [O_MINUS_LONE_PAIR],
    });
  });

  test("another lone pair is refused", () => {
    const guidance = tapInTutorial(started(), { placeKind: "lonePair", mapNumber: 4 });
    expect(guidance.session.pendingSource).toBeNull();
    expect(tutorialCoach(guidance).coachText).toBe(
      "Not that one: tap the glowing lone pair on the O⁻.",
    );
  });

  test("after the lone pair it rings the H; a wrong tap keeps the lone pair picked", () => {
    const picked = tapInTutorial(started(), O_MINUS_LONE_PAIR);
    expect(tutorialStage(picked)).toBe("guidedDestination");
    expect(tutorialCoach(picked)).toMatchObject({
      coachText: "Now tap the H it attacks. The electrons go there to make a new O–H bond.",
      isRefusal: false,
      ringedPlaces: [ATTACKED_H],
    });
    const refused = tapInTutorial(picked, HYDRONIUM_O);
    expect(refused.session.pendingSource).toEqual(picked.session.pendingSource);
    expect(refused.session.drawnArrows).toEqual([]);
    expect(tutorialCoach(refused).coachText).toBe("Not that one: tap the glowing H.");
  });
});

const afterArrowOne = (): TutorialGuidance => taps(started(), [O_MINUS_LONE_PAIR, ATTACKED_H]);

describe("arrow 2 is the learner's own", () => {
  test("the text says what to do, and nothing is ringed at first", () => {
    const guidance = afterArrowOne();
    expect(guidance.session.drawnArrows).toHaveLength(1);
    expect(tutorialStage(guidance)).toBe("ownSource");
    expect(tutorialCoach(guidance)).toMatchObject({
      coachText:
        "That's an arrow: from the electrons to where they go. Your turn: H can keep only one " +
        "bond, so the O–H bond's electrons go back to its O. Tap that bond, then the O.",
      ringedPlaces: [],
    });
  });

  test("8 seconds without a tap ring the bond", () => {
    expect(tutorialCoach(ringLate(afterArrowOne())).ringedPlaces).toEqual([BREAKING_BOND]);
  });

  test("a wrong tap is refused and rings the bond", () => {
    const refused = tapInTutorial(afterArrowOne(), O_MINUS_LONE_PAIR);
    expect(refused.session.pendingSource).toBeNull();
    expect(tutorialCoach(refused)).toMatchObject({
      coachText:
        "Not quite: start at the O–H bond between the H you just attacked and its O (now glowing).",
      isRefusal: true,
      ringedPlaces: [BREAKING_BOND],
    });
  });

  test("an accepted tap clears the refusal and the ring", () => {
    const refused = tapInTutorial(afterArrowOne(), O_MINUS_LONE_PAIR);
    const picked = tapInTutorial(refused, BREAKING_BOND);
    expect(tutorialStage(picked)).toBe("ownDestination");
    expect(tutorialCoach(picked)).toMatchObject({
      coachText: "Good. Now tap the O the electrons go to.",
      isRefusal: false,
      ringedPlaces: [],
    });
    expect(tutorialCoach(ringLate(picked)).ringedPlaces).toEqual([HYDRONIUM_O]);
  });

  test("a wrong destination is refused and rings the O", () => {
    const refused = taps(afterArrowOne(), [BREAKING_BOND, ATTACKED_H]);
    expect(refused.session.drawnArrows).toHaveLength(1);
    expect(tutorialCoach(refused)).toMatchObject({
      coachText:
        "Not quite: the electrons go back to the O at the other end of that bond (now glowing).",
      ringedPlaces: [HYDRONIUM_O],
    });
  });
});

describe("then Check", () => {
  const bothArrows = (): TutorialGuidance =>
    taps(started(), [O_MINUS_LONE_PAIR, ATTACKED_H, BREAKING_BOND, HYDRONIUM_O]);

  test("Check pulses, with the note on Hint", () => {
    const guidance = bothArrows();
    expect(tutorialStage(guidance)).toBe("check");
    expect(tutorialCoach(guidance)).toEqual({
      coachText:
        "Both arrows are drawn. Tap Check to see if they're right. Stuck on a step later? " +
        "Hint shows you, free in practice.",
      isRefusal: false,
      ringedPlaces: [],
      ringedLonePairArrow: null,
      checkPulses: true,
    });
  });

  test("taps change nothing while Check waits", () => {
    const guidance = bothArrows();
    expect(tapInTutorial(guidance, O_MINUS_LONE_PAIR)).toBe(guidance);
  });

  test("once checked the coach steps aside for the step screen's own feedback", () => {
    const guidance = bothArrows();
    const checked = { ...guidance, session: checkArrows(guidance.session) };
    expect(tutorialStage(checked)).toBe("finished");
    expect(tutorialCoach(checked)).toEqual({
      coachText: null,
      isRefusal: false,
      ringedPlaces: [],
      ringedLonePairArrow: null,
      checkPulses: false,
    });
  });
});
