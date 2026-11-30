/** Ketcher's API on its frame's window (item 10h), as far as Create uses it. */
export interface KetcherApi {
  setMolecule(structure: string): Promise<void>;
  getMolfile(format: "v2000"): Promise<string>;
}
