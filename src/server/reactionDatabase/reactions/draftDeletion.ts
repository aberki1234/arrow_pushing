/**
 * Deleting a draft (docs/SPEC.md §6, "Contributors"): the author of a reaction's unpublished
 * version (draft, submitted or changes requested) may delete it.
 *
 * Rules
 *   - Only that version goes; published versions stay (they are immutable: the database's
 *     trigger refuses deleting one).
 *   - The reviews of the deleted version go with it (a submitted one leaves the review queue).
 *   - Deleting version 1 deletes the reaction too, so its slug is free again; deleting version
 *     n+1 leaves version n, published, the newest again.
 *   - Only the version's author deletes it, whatever their site role; a blocked user deletes
 *     nothing (sitePermissions.ts createReactions). An access token cannot ask for it
 *     (backendServer/requests/accessTokenRequests.ts).
 */
import type { ReactionDatabase } from "../model/databaseTables.js";
import { ReactionDatabaseError } from "../model/reactionDatabaseErrors.js";
import { requireSiteAction } from "../users/siteUsers.js";
import { findReaction, type ReactionWithNewestVersion } from "./reactionVersions.js";

/** What a deletion removed. */
export interface DeletedVersion {
  readonly reactionSlug: string;
  readonly deletedReactionVersion: number;
  /** True when the deleted version was the reaction's only one. */
  readonly isReactionDeleted: boolean;
}

/** The reaction, if its newest version is unpublished and `userId` wrote it. */
async function deletableReaction(
  database: ReactionDatabase,
  reactionSlug: string,
  userId: string,
): Promise<ReactionWithNewestVersion> {
  const reaction = await findReaction(database, reactionSlug);
  if (reaction === undefined) {
    throw new ReactionDatabaseError("reaction-not-found", `no reaction "${reactionSlug}"`);
  }
  if (reaction.newestSubmissionStatus === "published") {
    throw new ReactionDatabaseError(
      "no-unpublished-version",
      `every version of "${reactionSlug}" is published: published versions are not deleted`,
    );
  }
  if (reaction.newestAuthorUserId !== userId) {
    throw new ReactionDatabaseError(
      "not-version-author",
      `version ${String(reaction.newestReactionVersion)} of "${reactionSlug}" is another ` +
        "user's",
    );
  }
  return reaction;
}

async function deleteInTransaction(
  transaction: ReactionDatabase,
  reactionSlug: string,
  userId: string,
): Promise<DeletedVersion> {
  await requireSiteAction(transaction, userId, "createReactions");
  const reaction = await deletableReaction(transaction, reactionSlug, userId);
  const { reactionId, newestReactionVersion } = reaction;
  await transaction
    .deleteFrom("arrowpush.reviews")
    .where("reactionId", "=", reactionId)
    .where("reactionVersion", "=", newestReactionVersion)
    .execute();
  await transaction
    .deleteFrom("arrowpush.reactionVersions")
    .where("reactionId", "=", reactionId)
    .where("reactionVersion", "=", newestReactionVersion)
    .execute();
  const isReactionDeleted = newestReactionVersion === 1;
  if (isReactionDeleted) {
    await transaction.deleteFrom("arrowpush.reactions").where("id", "=", reactionId).execute();
  }
  return { reactionSlug, deletedReactionVersion: newestReactionVersion, isReactionDeleted };
}

/**
 * Delete the reaction's unpublished version (see the rules above). Refusals
 * (ReactionDatabaseError): not-allowed (blocked), reaction-not-found, no-unpublished-version,
 * not-version-author.
 */
export function deleteUnpublishedVersion(
  database: ReactionDatabase,
  reactionSlug: string,
  userId: string,
): Promise<DeletedVersion> {
  return database
    .transaction()
    .execute((transaction) => deleteInTransaction(transaction, reactionSlug, userId));
}
