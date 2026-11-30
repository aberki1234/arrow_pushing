import { describe, expect, it } from "vitest";
import { COMMON_MOLECULES } from "./commonMolecules.js";
import { moleculesMatching, moleculesNamedIn } from "./moleculeSearch.js";

const namesOf = (molecules: readonly { name: string }[]): string[] =>
  molecules.map((molecule) => molecule.name);

describe("moleculesMatching", () => {
  it("finds nothing for an empty query", () => {
    expect(moleculesMatching("  ", COMMON_MOLECULES)).toEqual([]);
  });

  it("puts an exact name first, then names starting with the query", () => {
    const found = namesOf(moleculesMatching("bromo", COMMON_MOLECULES));
    expect(found[0]).toBe("bromomethane");
    expect(found).toContain("bromoethane");
  });

  it("reads a formula or abbreviation in any case", () => {
    expect(namesOf(moleculesMatching("naoh", COMMON_MOLECULES))[0]).toBe("hydroxide");
    expect(namesOf(moleculesMatching("Br2", COMMON_MOLECULES))[0]).toBe("bromine");
    expect(namesOf(moleculesMatching("tbubr", COMMON_MOLECULES))[0]).toBe(
      "2-bromo-2-methylpropane",
    );
  });

  it("ignores spaces and hyphens when comparing", () => {
    expect(namesOf(moleculesMatching("tert butyl bromide", COMMON_MOLECULES))[0]).toBe(
      "2-bromo-2-methylpropane",
    );
  });

  it("matches a word inside a longer name", () => {
    expect(namesOf(moleculesMatching("hexanone", COMMON_MOLECULES))).toContain("cyclohexanone");
  });

  it("forgives a small typo when nothing else matches", () => {
    expect(namesOf(moleculesMatching("hydroxyde", COMMON_MOLECULES))[0]).toBe("hydroxide");
    expect(namesOf(moleculesMatching("cyclohexanon", COMMON_MOLECULES))[0]).toBe("cyclohexanone");
    expect(moleculesMatching("xq", COMMON_MOLECULES)).toEqual([]);
  });

  it("offers a stand-in, with its note, for a reagent that cannot be drawn yet", () => {
    const [standIn] = moleculesMatching("FeBr3", COMMON_MOLECULES);
    expect(standIn?.name).toBe("aluminium bromide");
    expect(standIn?.note).toContain("FeBr₃");
  });

  it("returns at most the limit, each molecule once", () => {
    const found = moleculesMatching("e", COMMON_MOLECULES, 5);
    expect(found).toHaveLength(5);
    expect(new Set(namesOf(found)).size).toBe(5);
  });
});

describe("moleculesNamedIn", () => {
  it("finds the molecules a reaction's name mentions, in the order written", () => {
    expect(
      namesOf(moleculesNamedIn("SN2 of bromomethane with hydroxide", COMMON_MOLECULES)),
    ).toEqual(["bromomethane", "hydroxide"]);
  });

  it("prefers the longest name and finds formulas as written", () => {
    expect(
      namesOf(moleculesNamedIn("Bromination of benzene with Br2 and FeBr3", COMMON_MOLECULES)),
    ).toEqual(["benzene", "bromine", "aluminium bromide"]);
    expect(namesOf(moleculesNamedIn("E1 of tert-butyl bromide", COMMON_MOLECULES))).toEqual([
      "2-bromo-2-methylpropane",
    ]);
  });

  it("skips a name used as the kind of reaction", () => {
    expect(
      namesOf(moleculesNamedIn("Hydride reduction of cyclohexanone", COMMON_MOLECULES)),
    ).toEqual(["cyclohexanone"]);
    expect(moleculesNamedIn("Amide formation", COMMON_MOLECULES)).toEqual([]);
    expect(
      namesOf(moleculesNamedIn("Bromide displacement on 1-bromobutane", COMMON_MOLECULES)),
    ).toEqual(["1-bromobutane"]);
    expect(namesOf(moleculesNamedIn("Opening an epoxide with azide", COMMON_MOLECULES))).toEqual([
      "azide",
    ]);
  });

  it("does not find a formula inside an ordinary word", () => {
    expect(moleculesNamedIn("Hi there, this is chemistry", COMMON_MOLECULES)).toEqual([]);
  });
});
