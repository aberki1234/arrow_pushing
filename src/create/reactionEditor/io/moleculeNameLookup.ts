/**
 * A molecule's name looked up online, for names Create's own list lacks (docs/SPEC.md §5,
 * "Create", Start; 2026-11-30): PubChem's PUG REST service (NIH, public, CORS open) gives the
 * SMILES of the first compound with that name. Only the typed name is sent. The molecule keeps the
 * name the author typed; PubChem's title is kept as an alias when it differs.
 */
import { isRecord } from "../../../core/jsonValues/jsonValues.js";
import type { CommonMolecule } from "../../reactionEditing/draft/commonMolecules.js";

export type NameLookup =
  | { readonly outcome: "found"; readonly molecule: CommonMolecule }
  | { readonly outcome: "not found"; readonly reason: string };

/** A lookup not answered by then is given up, as if offline. */
const LOOKUP_TIMEOUT_MILLISECONDS = 8000;
const PUBCHEM_NAME_ADDRESS = "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/";

/** PubChem's first property record (its keys are PubChem's own PascalCase). */
function firstProperties(body: unknown): Record<string, unknown> {
  const table = isRecord(body) ? body.PropertyTable : undefined;
  const rows = isRecord(table) ? table.Properties : undefined;
  const first: unknown = Array.isArray(rows) ? rows[0] : undefined;
  return isRecord(first) ? first : {};
}

const textOf = (value: unknown): string | undefined =>
  typeof value === "string" && value !== "" ? value : undefined;

export async function lookUpMoleculeName(
  typedName: string,
  fetchFunction: typeof fetch = fetch,
  timeoutMilliseconds = LOOKUP_TIMEOUT_MILLISECONDS,
): Promise<NameLookup> {
  const name = typedName.trim();
  const notFound: NameLookup = {
    outcome: "not found",
    reason: `No molecule called "${name}" was found. Check the spelling, or draw it.`,
  };
  try {
    const address = `${PUBCHEM_NAME_ADDRESS}${encodeURIComponent(name)}/property/SMILES,Title/JSON`;
    const response = await fetchFunction(address, {
      signal: AbortSignal.timeout(timeoutMilliseconds),
    });
    if (!response.ok) {
      return notFound;
    }
    const properties = firstProperties(await response.json());
    const smiles = textOf(properties.SMILES) ?? textOf(properties.IsomericSMILES);
    if (smiles === undefined) {
      return notFound;
    }
    const title = textOf(properties.Title);
    const aliases =
      title === undefined || title.toLowerCase() === name.toLowerCase() ? [] : [title];
    return { outcome: "found", molecule: { name, smiles, aliases } };
  } catch {
    return {
      outcome: "not found",
      reason: "The name could not be looked up (are you offline?). Draw the molecule instead.",
    };
  }
}
