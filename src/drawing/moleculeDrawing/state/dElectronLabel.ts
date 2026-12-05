/**
 * How a d-block metal's d electrons are shown (docs/transition-metals.md): one chip beside the
 * symbol holding two dots and the d count ("d¹⁰"), standing in for the dots of its lone pairs and
 * tapped like one. The oxidation state is only in its screen-reader name, not drawn again beside
 * the metal (the owner, 2026-12-05).
 */
import {
  type StateAtom,
  dElectronCount,
  oxidationState,
} from "../../../core/stateGraphs/stateGraph.js";

const ROMAN_NUMERALS = ["0", "I", "II", "III", "IV", "V", "VI", "VII", "VIII"];
const SUPERSCRIPT_DIGITS = ["⁰", "¹", "²", "³", "⁴", "⁵", "⁶", "⁷", "⁸", "⁹"];
const ELEMENT_TO_NAME: ReadonlyMap<string, string> = new Map([
  ["Cr", "chromium"],
  ["Cu", "copper"],
  ["Os", "osmium"],
]);

function romanNumeral(value: number): string {
  return value < 0 ? `−${romanNumeral(-value)}` : (ROMAN_NUMERALS[value] ?? String(value));
}

function superscript(value: number): string {
  return String(value).replace(/\d/gu, (digit) => SUPERSCRIPT_DIGITS[Number(digit)] ?? digit);
}

/** The d count in a d-block metal's chip, e.g. "d¹⁰"; null for other atoms. */
export function dElectronLabel(atom: StateAtom): string | null {
  const dElectrons = dElectronCount(atom);
  return dElectrons === null ? null : `d${superscript(dElectrons)}`;
}

/** The screen-reader name of the label, e.g. "d electrons on Cu2, copper(I), d10". */
export function dElectronAccessibleName(atom: StateAtom): string {
  const name = ELEMENT_TO_NAME.get(atom.element) ?? atom.element;
  const state = oxidationState(atom) ?? 0;
  return (
    `d electrons on ${atom.element}${String(atom.mapNumber)}, ` +
    `${name}(${romanNumeral(state)}), d${String(dElectronCount(atom) ?? 0)}`
  );
}
