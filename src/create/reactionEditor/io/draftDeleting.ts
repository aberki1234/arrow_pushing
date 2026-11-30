/**
 * Delete on Your mechanisms (docs/SPEC.md §6, "Contributors", deleting a draft): delete the
 * draft through the store (the file, or on the server the reaction's unpublished version), list
 * again, and say what happened. Which rows offer it: model/reviewView.ts isDeletableDraft.
 */
import type { ListedReactionFile, ReactionFileStore } from "../model/reactionFileStoreInterface.js";

export async function deleteAndDescribe(
  fileName: string,
  files: readonly ListedReactionFile[] | null,
  fileStore: Pick<ReactionFileStore, "deleteDraft">,
  afterwards: () => void,
): Promise<{ tone: "good" | "bad"; text: string }> {
  const title = files?.find((file) => file.fileName === fileName)?.title ?? fileName;
  try {
    await fileStore.deleteDraft(fileName);
  } catch (error: unknown) {
    return {
      tone: "bad",
      text: `Not deleted: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
  afterwards();
  return { tone: "good", text: `Deleted ${title}.` };
}
