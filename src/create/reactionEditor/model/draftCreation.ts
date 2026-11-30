/**
 * Create's Start stage (docs/SPEC.md §5, "Create"): a new draft from the reaction's name (its slug
 * made from it, reactionEditing/draft/reactionSlugs.ts), the starting materials as SMILES (the
 * molecule list's, joined with "."; reactionEditing/draft/startState.ts), optional conditions and
 * the signed-in author; the drawing of each molecule and of them together; and one molecule drawn
 * in the structure editor read as SMILES.
 */
import type { ChemistryToolkit } from "../../../tooling/chemistryToolkit/chemistryToolkit.js";
import {
  newReactionDraft,
  type ReactionDocument,
} from "../../reactionEditing/draft/reactionDraft.js";
import { slugFromTitle } from "../../reactionEditing/draft/reactionSlugs.js";
import { draftDrawing } from "./editorView.js";
import {
  type DraftState,
  StructureEntryError,
  stateFromPastedSmiles,
} from "../../reactionEditing/draft/startState.js";
import { molfileToStructure } from "../../reactionEditing/mechanism/structureExchange.js";
import type { StateDrawing } from "../../../drawing/moleculeDrawing/state/stateDrawing.js";

/** One molecule on the Start stage's list (workspaces/StartingMaterialsList.svelte). */
export interface StartingMaterial {
  readonly key: number;
  readonly name: string;
  readonly smiles: string;
}

export type DraftCreation =
  | { readonly outcome: "created"; readonly document: ReactionDocument }
  | { readonly outcome: "refused"; readonly reason: string };

export interface DraftStart {
  /** The reaction's name; its slug is made from it (reactionEditing/draft/reactionSlugs.ts). */
  readonly title: string;
  /** The starting materials as SMILES (the molecule list joins them with "."). */
  readonly pastedSmiles: string;
  readonly conditionsLabel: string;
  /** The signed-in author's name (the server's), or absent with make editor. */
  readonly authorName?: string | undefined;
}

type StructureReading = Pick<
  ChemistryToolkit,
  "readStructure" | "laidOutAtoms" | "readMolblock" | "canonicalStereoSmiles"
>;

const NO_MOLECULES = "Add the molecules that react.";

function refusedFor(error: unknown): DraftCreation {
  if (error instanceof StructureEntryError) {
    return { outcome: "refused", reason: error.message };
  }
  throw error;
}

/** The start state from the starting materials' SMILES. */
function startStateOf(fields: DraftStart, toolkit: StructureReading): DraftState {
  if (fields.pastedSmiles.trim() === "") {
    throw new StructureEntryError("smiles-not-readable", NO_MOLECULES);
  }
  return stateFromPastedSmiles(fields.pastedSmiles, toolkit);
}

/**
 * One molecule drawn in the structure editor as plain SMILES (map numbers dropped), for the Start
 * stage's molecule list; undefined if it cannot be read or is empty.
 */
export function smilesOfDrawing(molfile: string, toolkit: StructureReading): string | undefined {
  try {
    const { mappedSmiles } = molfileToStructure(molfile, toolkit, []);
    const smiles = mappedSmiles.replace(/:\d+\]/g, "]");
    return smiles === "" ? undefined : smiles;
  } catch {
    return undefined;
  }
}

export function createdDraft(
  fields: DraftStart,
  takenSlugs: Iterable<string>,
  toolkit: StructureReading,
): DraftCreation {
  const title = fields.title.trim();
  if (title === "") {
    return { outcome: "refused", reason: "The reaction needs a name." };
  }
  try {
    const startState = startStateOf(fields, toolkit);
    const reactionSlug = slugFromTitle(title, takenSlugs);
    const authorName = fields.authorName?.trim() ?? "";
    const document = {
      ...newReactionDraft({ reactionSlug, title, startState }),
      conditionsLabel: fields.conditionsLabel.trim(),
      authors: authorName === "" ? [] : [{ name: authorName, url: null }],
    };
    return { outcome: "created", document };
  } catch (error) {
    return refusedFor(error);
  }
}

export type SmilesPreview =
  | { readonly outcome: "empty" }
  | { readonly outcome: "drawn"; readonly drawing: StateDrawing }
  | { readonly outcome: "refused"; readonly reason: string };

/** The Start stage's live drawing of the molecules typed so far. */
export function previewOfPastedSmiles(
  pastedSmiles: string,
  toolkit: StructureReading,
): SmilesPreview {
  if (pastedSmiles.trim() === "") {
    return { outcome: "empty" };
  }
  const creation = createdDraft(
    { title: "Preview", pastedSmiles, conditionsLabel: "" },
    [],
    toolkit,
  );
  if (creation.outcome === "refused") {
    return creation;
  }
  const { drawing } = draftDrawing(creation.document, String(creation.document.startStateId));
  return { outcome: "drawn", drawing };
}
