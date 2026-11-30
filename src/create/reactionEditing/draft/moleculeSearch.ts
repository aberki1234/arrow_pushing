/**
 * Finding a molecule by name on Create's Start stage (docs/SPEC.md §5, "Create", Start;
 * 2026-11-30): the suggestions under the "Add a molecule" box, and the molecules a reaction's name
 * already mentions ("SN2 of bromomethane with hydroxide" offers both).
 *
 * Search ranking, best first: the query is a name or alias; a name or alias starts with it; a word
 * of one starts with it; one contains it; failing all those, it is a name or alias with a small
 * typo (at most one wrong letter per four, from five letters). Case, spaces and hyphens are
 * ignored. A stand-in (an entry with a note) is found only by its aliases, never by the name it
 * shares.
 * Names in a title: each name or alias found as a whole word (a formula or abbreviation only as
 * written, so "Hi" is not hydrogen iodide), longest first so "tert-butyl bromide" is not "bromide",
 * and not when it names the kind of reaction ("hydride reduction", "amide formation").
 */
import type { CommonMolecule } from "./commonMolecules.js";

const SUGGESTION_LIMIT = 8;
const NO_MATCH = Number.POSITIVE_INFINITY;

const squashed = (text: string): string => text.toLowerCase().replace(/[\s-]+/g, "");

const namesOf = (molecule: CommonMolecule): string[] => [molecule.name, ...molecule.aliases];

/** The names a molecule is found by: a stand-in only by its aliases. */
const searchedNamesOf = (molecule: CommonMolecule): readonly string[] =>
  molecule.note === undefined ? namesOf(molecule) : molecule.aliases;

const TYPO_RANK = 4;
const SHORTEST_TYPO_QUERY = 5;
const LETTERS_PER_TYPO = 4;

/** Levenshtein distance: the fewest letters inserted, deleted or changed to make one the other. */
function editDistance(first: string, second: string): number {
  let previous = [...Array(second.length + 1).keys()];
  for (let row = 1; row <= first.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= second.length; column += 1) {
      const change = first[row - 1] === second[column - 1] ? 0 : 1;
      current.push(
        Math.min(
          (previous[column] ?? 0) + 1,
          (current[column - 1] ?? 0) + 1,
          (previous[column - 1] ?? 0) + change,
        ),
      );
    }
    previous = current;
  }
  return previous[second.length] ?? 0;
}

/** Whether the query is the name with a small typo (see the module comment). */
function isTypoOf(name: string, query: string): boolean {
  return (
    query.length >= SHORTEST_TYPO_QUERY &&
    editDistance(squashed(name), query) <= Math.floor(query.length / LETTERS_PER_TYPO)
  );
}

/** How well one name answers the query (lower is better), or NO_MATCH. */
function rankOf(name: string, query: string): number {
  const whole = squashed(name);
  if (whole === query) {
    return 0;
  }
  if (whole.startsWith(query)) {
    return 1;
  }
  const words = name.toLowerCase().split(/[\s\-(),]+/);
  if (words.some((word) => word.startsWith(query))) {
    return 2;
  }
  return whole.includes(query) ? 3 : NO_MATCH;
}

/** The molecules best matching what the author typed, best first. */
export function moleculesMatching(
  query: string,
  molecules: readonly CommonMolecule[],
  limit = SUGGESTION_LIMIT,
): CommonMolecule[] {
  const wanted = squashed(query);
  if (wanted === "") {
    return [];
  }
  const ranked = molecules.map((molecule, order) => ({
    molecule,
    order,
    rank: Math.min(...searchedNamesOf(molecule).map((name) => rankOf(name, wanted))),
  }));
  const found = ranked.some(({ rank }) => rank !== NO_MATCH)
    ? ranked
    : ranked.map((entry) => ({
        ...entry,
        rank: searchedNamesOf(entry.molecule).some((name) => isTypoOf(name, wanted))
          ? TYPO_RANK
          : NO_MATCH,
      }));
  return found
    .filter(({ rank }) => rank !== NO_MATCH)
    .sort((first, second) => first.rank - second.rank || first.order - second.order)
    .slice(0, limit)
    .map(({ molecule }) => molecule);
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Words that, after a molecule's name, make it the kind of reaction rather than a reactant. */
const KINDS_OF_REACTION =
  "reductions?|formations?|additions?|shifts?|transfers?|abstractions?|migrations?|eliminations?|" +
  "substitutions?|attacks?|hydrolysis|exchanges?|displacements?|openings?|cleavages?|couplings?";

/**
 * A formula or abbreviation (any capital) matches only as written; a name in any case; neither
 * when followed by a kind of reaction.
 */
const patternOf = (name: string): RegExp =>
  new RegExp(
    `(?<![\\w-])${escaped(name)}(?![\\w-])(?!\\s+(?:${KINDS_OF_REACTION})\\b)`,
    /[A-Z]/.test(name) ? "g" : "gi",
  );

/** The molecules a reaction's name mentions, in the order they are written. */
export function moleculesNamedIn(
  title: string,
  molecules: readonly CommonMolecule[],
): CommonMolecule[] {
  const candidates = molecules
    .flatMap((molecule) => searchedNamesOf(molecule).map((name) => ({ molecule, name })))
    .filter(({ name }) => /\w/.test(name))
    .sort((first, second) => second.name.length - first.name.length);
  const taken: boolean[] = Array.from({ length: title.length }, () => false);
  const found: { molecule: CommonMolecule; at: number }[] = [];
  for (const { molecule, name } of candidates) {
    for (const match of title.matchAll(patternOf(name))) {
      const span = taken.slice(match.index, match.index + name.length);
      if (!span.some(Boolean)) {
        taken.fill(true, match.index, match.index + name.length);
        found.push({ molecule, at: match.index });
      }
    }
  }
  const ordered = found
    .sort((first, second) => first.at - second.at)
    .map(({ molecule }) => molecule);
  return [...new Set(ordered)];
}
