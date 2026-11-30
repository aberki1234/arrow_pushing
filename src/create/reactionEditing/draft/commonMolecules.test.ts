/**
 * Tests for commonMolecules.ts: every molecule an author can add by name becomes a start state,
 * and no name or alias is given to two molecules.
 */
import { beforeAll, describe, expect, it } from "vitest";
import {
  type ChemistryToolkit,
  loadChemistryToolkit,
} from "../../../tooling/chemistryToolkit/chemistryToolkit.js";
import { COMMON_MOLECULES } from "./commonMolecules.js";
import { stateFromPastedSmiles } from "./startState.js";

let toolkit: ChemistryToolkit;

beforeAll(async () => {
  toolkit = await loadChemistryToolkit();
});

describe("COMMON_MOLECULES", () => {
  it.each(COMMON_MOLECULES.map((molecule) => [molecule.name, molecule.smiles]))(
    "%s reads as a start state",
    (name, smiles) => {
      expect(stateFromPastedSmiles(smiles, toolkit).mappedSmiles, name).not.toBe("");
    },
  );

  it("gives each name or alias to one molecule only (a stand-in shares only its name)", () => {
    const names = COMMON_MOLECULES.flatMap((molecule) =>
      molecule.note === undefined ? [molecule.name, ...molecule.aliases] : molecule.aliases,
    ).map((name) => name.toLowerCase());
    const repeated = names.filter((name, index) => names.indexOf(name) !== index);
    expect(repeated).toEqual([]);
  });
});
