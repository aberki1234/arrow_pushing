// Prints each state reached from a start mapped SMILES by arrow sets or species changes, using the
// app's own engine (so a state written into a reaction file is exactly what the step produces).
//
//   npx tsx .claude/skills/drafting-master-syntheses/scripts/state_engine.ts INPUT.json
//   INPUT: { "start": "<mapped SMILES>",
//            "steps": [ { "arrows": ["lp O7 -> σ O7-C3", ...] } | { "added": "<SMILES>", "removed": [n] } ] }
//
// Output: "start: <smiles>" then "after N: <smiles>" per step. An engine refusal is thrown.
import { readFileSync } from "node:fs";
import { parseCurvedArrow } from "../../../../src/core/arrowNotation/curvedArrowNotation.js";
import {
  applyCurvedArrows,
  applySpeciesChange,
} from "../../../../src/core/stateGraphs/arrowApplication.js";
import { stateGraphFromMappedSmiles } from "../../../../src/core/stateGraphs/mappedSmilesReading.js";
import { mappedSmilesFromStateGraph } from "../../../../src/core/stateGraphs/mappedSmilesWriting.js";

const input = JSON.parse(readFileSync(process.argv[2] ?? "", "utf-8")) as {
  start: string;
  steps: { arrows?: string[]; added?: string; removed?: number[] }[];
};
let graph = stateGraphFromMappedSmiles(input.start);
console.log("start:", mappedSmilesFromStateGraph(graph));
input.steps.forEach((step, index) => {
  if (step.arrows !== undefined) {
    graph = applyCurvedArrows(
      graph,
      step.arrows.map((notation) => parseCurvedArrow(notation)),
    );
  } else {
    graph = applySpeciesChange(
      graph,
      step.added === undefined ? undefined : stateGraphFromMappedSmiles(step.added),
      step.removed ?? [],
    );
  }
  console.log(`after ${String(index + 1)}:`, mappedSmilesFromStateGraph(graph));
});
