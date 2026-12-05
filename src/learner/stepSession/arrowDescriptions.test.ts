/** Tests for arrowDescriptions.ts. */
import { expect, test } from "vitest";
import {
  parseCurvedArrow,
  parseElectronLocus,
} from "../../core/arrowNotation/curvedArrowNotation.js";
import type { FormingAtomChoice } from "./arrowPicking.js";
import { describeCurvedArrow, formingAtomChoicePrompt } from "./arrowDescriptions.js";

test.each([
  ["lp O1 -> σ O1-C2", "lone pair on O1 → new bond O1–C2"],
  // A d-block metal's nonbonding electrons are its d electrons (docs/transition-metals.md).
  ["lp Cu8 -> σ Cu8-C2", "d electrons on Cu8 → new bond C2–Cu8"],
  ["σ Cu8-C2 -> lp Cu8", "bond C2–Cu8 → d electrons on Cu8"],
  ["σ C2-Br3 -> lp Br3", "bond C2–Br3 → lone pair on Br3"],
  ["π C3-C5 -> σ C3-C9", "π bond C3=C5 → new bond C3–C9"],
  ["lp O6 -> π C5-O6", "lone pair on O6 → new π bond C5=O6"],
  ["rad Br1 ~> σ Br1-H2", "unpaired electron on Br1 ⇀ new bond Br1–H2"],
  ["σ H2-C3 ~> rad C3", "bond H2–C3 ⇀ unpaired electron on C3"],
])("%s", (notation, expected) => {
  expect(describeCurvedArrow(parseCurvedArrow(notation))).toBe(expected);
});

test("the forming atom question names the atom bonded to by element, as learners see it", () => {
  const choice: FormingAtomChoice = {
    targetMapNumber: 4,
    options: [
      { formingMapNumber: 1, destination: parseElectronLocus("σ C1-H4") },
      { formingMapNumber: 2, destination: parseElectronLocus("σ C2-H4") },
    ],
  };
  // Learners see no map numbers: the badges ① ② say which atom is which.
  expect(formingAtomChoicePrompt(choice)).toBe(
    "Which atom forms the new bond to H? Tap ① or ②. Esc cancels.",
  );
});
