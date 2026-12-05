/**
 * Start here's tutorial: the guidance laid over the step screen (SPEC §5, "Start here"; pipeline
 * item 1; tried as the mockup mockups/start-here/).
 *
 * The tutorial is an ordinary practice run of the reaction content/startHere.json names. Its
 * first step's canonical arrows say which taps are expected:
 *   arrow 1      guided: its pick targets are ringed, and a tap that would not pick the expected
 *                source or draw the expected arrow is refused with "Not that one: …"
 *   arrow 2 on   the learner's own: the text says what to do; the targets are ringed only after a
 *                refused tap ("Not quite: …") or 8 seconds without a tap (ringLate)
 *   then         Check pulses; taps change nothing until it is pressed
 * Once checked, the step screen's own feedback takes over.
 *
 * The coach's words are the ones the owner tried in the mockup, written for hydroxide and
 * hydronium (a test keeps content/startHere.json naming it); the ringed targets come from the
 * arrows, so they follow the reaction file.
 */
import type { CurvedArrow, ElectronLocus } from "../../core/arrowNotation/curvedArrowNotation.js";
import type { TappedPlace } from "../stepSession/arrowPicking.js";
import { stepsLeaving } from "../stepSession/sessionReaction.js";
import { type StepSession, tapPlace } from "../stepSession/stepSession.js";

/** How long arrow 2 waits for a tap before its target is ringed. */
export const LATE_RING_MILLISECONDS = 8000;

/** The arrows ringed from the start; the rest are the learner's own. */
const GUIDED_ARROW_COUNT = 1;

export interface TutorialGuidance {
  readonly session: StepSession;
  /** Why the last tap was refused; null after an accepted one. */
  readonly refusalMessage: string | null;
  /** The learner's own arrow is ringed (after a refused tap or LATE_RING_MILLISECONDS). */
  readonly ownArrowRinged: boolean;
}

export type TutorialStage =
  "guidedSource" | "guidedDestination" | "ownSource" | "ownDestination" | "check" | "finished";

export interface TutorialCoach {
  /** null once checked: the step screen's own feedback shows. */
  readonly coachText: string | null;
  readonly isRefusal: boolean;
  /** Pick targets to ring; a lone pair means one lone pair on its atom (any is accepted). */
  readonly ringedPlaces: readonly TappedPlace[];
  /** A ringed lone pair is the one nearest this atom (where the arrow goes); null: none. */
  readonly ringToward: number | null;
  readonly checkPulses: boolean;
}

const STAGE_TO_COACH_TEXT: Readonly<Record<Exclude<TutorialStage, "finished">, string>> = {
  guidedSource:
    "Arrows start where the electrons are. Tap a lone pair on the O⁻: the glowing pair of dots, " +
    "or any other pair on it.",
  guidedDestination: "Now tap the H it attacks. The electrons go there to make a new O–H bond.",
  ownSource:
    "That's an arrow: from the electrons to where they go. Your turn: H can keep only one bond, " +
    "so the O–H bond's electrons go back to its O. Tap that bond, then the O.",
  ownDestination: "Good. Now tap the O the electrons go to.",
  check:
    "Both arrows are drawn. Tap Check to see if they're right. Stuck on a step later? Hint shows " +
    "you, free in practice.",
};

function refusalMessageOf(stage: TutorialStage, tapped: TappedPlace): string {
  switch (stage) {
    case "guidedSource":
      return tapped.placeKind === "atom" || tapped.placeKind === "bond"
        ? "Not that one: arrows start at electrons. Tap the glowing lone pair on the O⁻."
        : "Not that one: tap the glowing lone pair on the O⁻.";
    case "guidedDestination":
      return "Not that one: tap the glowing H.";
    case "ownSource":
      return (
        "Not quite: start at the O–H bond between the H you just attacked and its O " +
        "(now glowing)."
      );
    default:
      return (
        "Not quite: the electrons go back to the O at the other end of that bond " +
        "(now glowing)."
      );
  }
}

export function startTutorialGuidance(session: StepSession): TutorialGuidance {
  return { session, refusalMessage: null, ownArrowRinged: false };
}

function expectedArrows(session: StepSession): readonly CurvedArrow[] {
  return stepsLeaving(session.reaction, session.currentStateId)[0]?.canonicalArrows ?? [];
}

function expectedArrow(session: StepSession): CurvedArrow | undefined {
  return expectedArrows(session)[session.drawnArrows.length];
}

export function tutorialStage(guidance: TutorialGuidance): TutorialStage {
  const { session } = guidance;
  if (session.phase !== "drawing") {
    return "finished";
  }
  if (expectedArrow(session) === undefined) {
    return "check";
  }
  const guided = session.drawnArrows.length < GUIDED_ARROW_COUNT;
  if (session.pendingSource === null) {
    return guided ? "guidedSource" : "ownSource";
  }
  return guided ? "guidedDestination" : "ownDestination";
}

function sameLocus(first: ElectronLocus | null, second: ElectronLocus): boolean {
  const mapNumbers = (locus: ElectronLocus): string =>
    locus.atoms
      .map((atom) => atom.mapNumber)
      .sort((first, second) => first - second)
      .join(" ");
  return (
    first !== null &&
    first.locusKind === second.locusKind &&
    mapNumbers(first) === mapNumbers(second)
  );
}

/** Whether the session after a tap has the expected source picked or the expected arrow drawn. */
function tapAccepted(before: StepSession, after: StepSession, expected: CurvedArrow): boolean {
  if (before.pendingSource === null) {
    return sameLocus(after.pendingSource, expected.source);
  }
  const drawn = after.drawnArrows[before.drawnArrows.length];
  return (
    drawn !== undefined &&
    sameLocus(drawn.source, expected.source) &&
    sameLocus(drawn.destination, expected.destination)
  );
}

/** A tap on the step screen during the tutorial: applied if expected, otherwise refused. */
export function tapInTutorial(guidance: TutorialGuidance, tapped: TappedPlace): TutorialGuidance {
  const stage = tutorialStage(guidance);
  const expected = expectedArrow(guidance.session);
  if (stage === "check" || stage === "finished" || expected === undefined) {
    return guidance;
  }
  const after = tapPlace(guidance.session, tapped);
  if (tapAccepted(guidance.session, after, expected)) {
    return { session: after, refusalMessage: null, ownArrowRinged: false };
  }
  return { ...guidance, refusalMessage: refusalMessageOf(stage, tapped), ownArrowRinged: true };
}

/** LATE_RING_MILLISECONDS without a tap: ring the learner's own arrow's next target. */
export function ringLate(guidance: TutorialGuidance): TutorialGuidance {
  return { ...guidance, ownArrowRinged: true };
}

function sourcePlace(source: ElectronLocus): TappedPlace {
  const [first, second] = source.atoms;
  if (second === undefined) {
    return { placeKind: "lonePair", mapNumber: first.mapNumber };
  }
  return { placeKind: "bond", mapNumbers: [first.mapNumber, second.mapNumber] };
}

/** The atom to tap for a destination: its atom not among the source's, else its first. */
function destinationMapNumber(arrow: CurvedArrow): number {
  const sourceMapNumbers = new Set(arrow.source.atoms.map((atom) => atom.mapNumber));
  const [firstAtom] = arrow.destination.atoms;
  const atom =
    arrow.destination.atoms.find((candidate) => !sourceMapNumbers.has(candidate.mapNumber)) ??
    firstAtom;
  return atom.mapNumber;
}

function destinationPlace(arrow: CurvedArrow): TappedPlace {
  return { placeKind: "atom", mapNumber: destinationMapNumber(arrow) };
}

function ringedPlacesOf(guidance: TutorialGuidance, stage: TutorialStage): TappedPlace[] {
  const expected = expectedArrow(guidance.session);
  const ringed =
    stage === "guidedSource" || stage === "guidedDestination" || guidance.ownArrowRinged;
  if (expected === undefined || !ringed) {
    return [];
  }
  return stage === "guidedSource" || stage === "ownSource"
    ? [sourcePlace(expected.source)]
    : [destinationPlace(expected)];
}

export function tutorialCoach(guidance: TutorialGuidance): TutorialCoach {
  const stage = tutorialStage(guidance);
  if (stage === "finished") {
    return {
      coachText: null,
      isRefusal: false,
      ringedPlaces: [],
      ringToward: null,
      checkPulses: false,
    };
  }
  const isRefusal = guidance.refusalMessage !== null;
  const ringedPlaces = ringedPlacesOf(guidance, stage);
  const expected = expectedArrow(guidance.session);
  const ringsLonePair = ringedPlaces.some((place) => place.placeKind === "lonePair");
  return {
    coachText: guidance.refusalMessage ?? STAGE_TO_COACH_TEXT[stage],
    isRefusal,
    ringedPlaces,
    ringToward: ringsLonePair && expected !== undefined ? destinationMapNumber(expected) : null,
    checkPulses: stage === "check",
  };
}
