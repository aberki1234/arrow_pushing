import { describe, expect, it } from "vitest";
import { lookUpMoleculeName } from "./moleculeNameLookup.js";

/** A fake fetch answering every request with `body` (PubChem's JSON, read from text). */
function answering(status: number, body: string): { fetch: typeof fetch; urls: string[] } {
  const urls: string[] = [];
  const fakeFetch = ((url: string) => {
    urls.push(url);
    return Promise.resolve(new Response(body, { status }));
  }) as typeof fetch;
  return { fetch: fakeFetch, urls };
}

const TERT_BUTYL_BROMIDE = `{"PropertyTable": {"Properties": [
  {"CID": 10485, "SMILES": "CC(C)(C)Br", "Title": "2-Bromo-2-methylpropane"}]}}`;

describe("lookUpMoleculeName", () => {
  it("asks PubChem for the name's SMILES, keeping the typed name", async () => {
    const pubChem = answering(200, TERT_BUTYL_BROMIDE);
    const found = await lookUpMoleculeName(" tert-butyl bromide ", pubChem.fetch);
    expect(found).toEqual({
      outcome: "found",
      molecule: {
        name: "tert-butyl bromide",
        smiles: "CC(C)(C)Br",
        aliases: ["2-Bromo-2-methylpropane"],
      },
    });
    expect(pubChem.urls[0]).toBe(
      "https://pubchem.ncbi.nlm.nih.gov/rest/pug/compound/name/tert-butyl%20bromide/property/SMILES,Title/JSON",
    );
  });

  it("falls back to the older IsomericSMILES field", async () => {
    const pubChem = answering(
      200,
      `{"PropertyTable": {"Properties": [{"IsomericSMILES": "CCO"}]}}`,
    );
    expect(await lookUpMoleculeName("ethanol", pubChem.fetch)).toEqual({
      outcome: "found",
      molecule: { name: "ethanol", smiles: "CCO", aliases: [] },
    });
  });
});

describe("lookUpMoleculeName when PubChem cannot help", () => {
  it("says when PubChem does not know the name", async () => {
    const pubChem = answering(404, `{"Fault": {"Code": "PUGREST.NotFound"}}`);
    expect(await lookUpMoleculeName("flubberane", pubChem.fetch)).toEqual({
      outcome: "not found",
      reason: 'No molecule called "flubberane" was found. Check the spelling, or draw it.',
    });
  });

  it("gives up when PubChem does not answer in time", async () => {
    const silent = ((address: string, init?: RequestInit) =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new DOMException("aborted", "AbortError"));
        });
      })) as typeof fetch;
    expect(await lookUpMoleculeName("ethanol", silent, 10)).toEqual({
      outcome: "not found",
      reason: "The name could not be looked up (are you offline?). Draw the molecule instead.",
    });
  });

  it("says when the lookup could not be made", async () => {
    const offline = (() => Promise.reject(new TypeError("Failed to fetch"))) as typeof fetch;
    expect(await lookUpMoleculeName("ethanol", offline)).toEqual({
      outcome: "not found",
      reason: "The name could not be looked up (are you offline?). Draw the molecule instead.",
    });
  });
});
