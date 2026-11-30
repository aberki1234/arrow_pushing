/**
 * Publish's "Download the JSON file": the draft saved by the browser as `fileName`, indented as
 * the reaction files in content/ are (moved out of app/EditorApp.svelte, at the 500-line limit).
 */
import type { ReactionDocument } from "../../reactionEditing/draft/reactionDraft.js";

export function downloadDraft(fileName: string, document: ReactionDocument): void {
  const text = `${JSON.stringify(document, null, 2)}\n`;
  const link = window.document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(link.href);
}
