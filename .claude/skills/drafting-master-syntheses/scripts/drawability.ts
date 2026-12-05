// Checks that a learner can draw every canonical arrow of each reaction file with taps, as the
// step screen offers them, and that Check marks the canonical arrows correct. The linter proves an
// arrow set is valid chemistry; only this proves the picking rules offer each arrow's destination.
//
//   npx tsx .claude/skills/drafting-master-syntheses/scripts/drawability.ts FILE.json ...
//
// Prints one line per problem and exits 1 if there is any. Mirrors pickEachSource in
// src/learner/stepSession/largeReactionResponsiveness.test.ts.
import { readFileSync } from "node:fs";
import { formatElectronLocus } from "../../../../src/core/arrowNotation/curvedArrowNotation.js";
import { assessAttempt } from "../../../../src/core/attemptAssessment/attemptAssessment.js";
import { graphOf } from "../../../../src/core/attemptAssessment/preparedReaction.js";
import { readReactionFile } from "../../../../src/core/reactionFiles/reactionFileReading.js";
import { reactionScale } from "../../../../src/drawing/moleculeDrawing/shared/drawingLayout.js";
import { drawState } from "../../../../src/drawing/moleculeDrawing/state/stateDrawing.js";
import { destinationTargets } from "../../../../src/learner/stepSession/destinationTargets.js";
import {
  type SessionReaction,
  readSessionReaction,
} from "../../../../src/learner/stepSession/sessionReaction.js";

function drawingAt(reaction: SessionReaction, stateId: string) {
  const start = reaction.stateIdToState.get(reaction.startStateId);
  const state = reaction.stateIdToState.get(stateId);
  if (start === undefined || state === undefined) {
    throw new Error(`no state ${stateId}`);
  }
  const scale = reactionScale(
    graphOf(reaction.prepared, reaction.startStateId),
    start.displayFields.mapNumberToCoordinates,
  );
  return drawState(graphOf(reaction.prepared, stateId), state.displayFields, scale, {
    spectatorMapNumbers: reaction.spectatorMapNumbers,
    abbreviatedGroups: reaction.abbreviatedGroups,
  });
}

function problemsOf(path: string): string[] {
  const reading = readReactionFile(JSON.parse(readFileSync(path, "utf-8")));
  if (!("reactionFile" in reading)) {
    return [`${path}: not a reaction file (run the linter)`];
  }
  const reaction = readSessionReaction(reading.reactionFile);
  const problems: string[] = [];
  for (const step of reaction.steps.filter((candidate) => candidate.stepKind !== "change")) {
    const graph = graphOf(reaction.prepared, step.fromStateId);
    const drawing = drawingAt(reaction, step.fromStateId);
    const arrowType = step.stepKind === "radical" ? "fishHook" : "pair";
    step.canonicalArrows.forEach((curvedArrow, position) => {
      const offered = destinationTargets(drawing, graph, {
        source: curvedArrow.source,
        arrowType,
        drawnArrows: step.canonicalArrows.slice(0, position),
        formingAtomChoice: null,
      }).flatMap((target) =>
        target.options.map((option) => formatElectronLocus(option.destination)),
      );
      const wanted = formatElectronLocus(curvedArrow.destination);
      if (!offered.includes(wanted)) {
        problems.push(
          `${path}: step ${step.stepKey}, arrow ${String(position + 1)} from ` +
            `${formatElectronLocus(curvedArrow.source)}: ${wanted} is not offered ` +
            `(offered: ${offered.join(", ") || "nothing"})`,
        );
      }
    });
    const assessment = assessAttempt(reaction.prepared, step.fromStateId, step.canonicalArrows);
    if (assessment.assessmentKind !== "correct") {
      problems.push(
        `${path}: step ${step.stepKey}: Check marks the canonical arrows ` +
          `${assessment.assessmentKind}`,
      );
    }
  }
  return problems;
}

const problems = process.argv.slice(2).flatMap(problemsOf);
problems.forEach((line) => {
  console.log(line);
});
console.log(problems.length === 0 ? "every canonical arrow is drawable" : "");
process.exit(problems.length === 0 ? 0 : 1);
