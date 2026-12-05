/**
 * Plain words for a curved arrow in the learner's arrow list and in screen-reader messages,
 * e.g. "lone pair on O1 → new bond O1–C2", "π bond C3=C5 → new bond C3–C9".
 */
import { isDBlockMetal } from "../../core/stateGraphs/stateGraph.js";
import type { CurvedArrow, ElectronLocus } from "../../core/arrowNotation/curvedArrowNotation.js";
import type { FormingAtomChoice } from "./arrowPicking.js";

/** Badges for the atoms a learner chooses between, in the order of the choice's options. */
export const CHOICE_BADGE_TEXTS = ["①", "②"] as const;

/**
 * The question asked while the learner chooses which atom forms a new bond (issue #23). Learners
 * see no map numbers, so the atom bonded to is named by its element and the choices by badges.
 */
export function formingAtomChoicePrompt(formingAtomChoice: FormingAtomChoice): string {
  const [firstOption] = formingAtomChoice.options;
  const targetAtom = firstOption?.destination.atoms.find(
    (atom) => atom.mapNumber === formingAtomChoice.targetMapNumber,
  );
  const badges = CHOICE_BADGE_TEXTS.slice(0, formingAtomChoice.options.length).join(" or ");
  return (
    `Which atom forms the new bond to ${targetAtom?.element ?? "it"}? ` +
    `Tap ${badges}. Esc cancels.`
  );
}

/** "lone pair on O1", or "d electrons on Cu8" for a d-block metal (docs/transition-metals.md). */
function nonbondingName(locus: ElectronLocus, name: string): string {
  const element = locus.atoms[0].element;
  return isDBlockMetal(element) ? `d electrons on ${name}` : `lone pair on ${name}`;
}

function atomNames(locus: ElectronLocus): string[] {
  return locus.atoms.map((atom) => `${atom.element}${String(atom.mapNumber)}`);
}

export function describeSourceLocus(source: ElectronLocus): string {
  const [first = "", second = ""] = atomNames(source);
  switch (source.locusKind) {
    case "lonePair":
      return nonbondingName(source, first);
    case "unpairedElectron":
      return `unpaired electron on ${first}`;
    case "sigmaBond":
      return `bond ${first}–${second}`;
    case "piBond":
      return `π bond ${first}=${second}`;
  }
}

export function describeDestinationLocus(destination: ElectronLocus): string {
  const [first = "", second = ""] = atomNames(destination);
  switch (destination.locusKind) {
    case "lonePair":
      return nonbondingName(destination, first);
    case "unpairedElectron":
      return `unpaired electron on ${first}`;
    case "sigmaBond":
      return `new bond ${first}–${second}`;
    case "piBond":
      return `new π bond ${first}=${second}`;
  }
}

export function describeCurvedArrow(curvedArrow: CurvedArrow): string {
  const arrowSign = curvedArrow.electronsMoved === 2 ? "→" : "⇀";
  return (
    `${describeSourceLocus(curvedArrow.source)} ${arrowSign} ` +
    describeDestinationLocus(curvedArrow.destination)
  );
}
