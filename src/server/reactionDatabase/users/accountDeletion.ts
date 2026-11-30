/**
 * A signed-in user deletes their own account (docs/SPEC.md §6, "Account deletion").
 *
 * Terms
 *   keeping owner  The site owner's account (the oldest user whose site role is owner): it is
 *                  given every row that must outlive the deleted account.
 * Rules, all in one transaction (any failure changes nothing)
 *   - Refused for the owner (owner-account-kept: the site role may not deleteOwnAccount), for an
 *     unknown user (user-not-found), and while there is no keeping owner (no-site-owner).
 *   - Deleted: every unpublished version they authored (draft, submitted, changes requested) with
 *     the reviews of those versions, then any reaction left with no version; their access tokens,
 *     sessions, sign-in accounts, the verifications naming them, and the users row.
 *   - Kept: their published versions (CC BY-SA 4.0 cannot be withdrawn), unchanged but for
 *     author_user_id (migration 0006 allows that column alone), so the credits inside each
 *     published document stay as published, and the licence agreement date stays on its version.
 *   - Given to the keeping owner: the published versions' author_user_id, the reactions they
 *     own (owner_user_id) and the reviews they wrote (reviewer_user_id).
 * Better Auth's own deleteUser is not used: it deletes the user through its adapter, outside
 * this transaction, and the foreign keys of reactions, versions and reviews would refuse it.
 */
import { sql, type Transaction } from "kysely";
import type { ArrowpushTables, ReactionDatabase } from "../model/databaseTables.js";
import { ReactionDatabaseError } from "../model/reactionDatabaseErrors.js";
import { mayPerform } from "../model/sitePermissions.js";

export interface AccountDeletionSummary {
  /** Their unpublished versions, deleted. */
  readonly deletedVersionCount: number;
  /** Reactions whose only version was one of those. */
  readonly deletedReactionCount: number;
  /** Their published versions, kept and given to the keeping owner. */
  readonly keptPublishedVersionCount: number;
}

type DatabaseTransaction = Transaction<ArrowpushTables>;

/** The keeping owner's user id, after the refusals of the module comment. */
async function keepingOwnerFor(transaction: DatabaseTransaction, userId: string): Promise<string> {
  const leavingUser = await transaction
    .selectFrom("arrowpush.users")
    .select("siteRole")
    .where("id", "=", userId)
    .forUpdate()
    .executeTakeFirst();
  if (leavingUser === undefined) {
    throw new ReactionDatabaseError("user-not-found", `no user ${userId}`);
  }
  if (!mayPerform(leavingUser.siteRole, "deleteOwnAccount")) {
    throw new ReactionDatabaseError(
      "owner-account-kept",
      "the site owner's account cannot be deleted: it keeps the published reactions of " +
        "deleted accounts",
    );
  }
  const keepingOwner = await transaction
    .selectFrom("arrowpush.users")
    .select("id")
    .where("siteRole", "=", "owner")
    .orderBy("createdAt")
    .orderBy("id")
    .executeTakeFirst();
  if (keepingOwner === undefined) {
    throw new ReactionDatabaseError(
      "no-site-owner",
      "the site has no owner's account to keep your published reactions; try again later",
    );
  }
  return keepingOwner.id;
}

/** Delete their unpublished versions and those versions' reviews; the reactions they were of. */
async function deleteUnpublishedVersions(
  transaction: DatabaseTransaction,
  userId: string,
): Promise<string[]> {
  await sql`DELETE FROM arrowpush.reviews review USING arrowpush.reaction_versions version
    WHERE review.reaction_id = version.reaction_id
      AND review.reaction_version = version.reaction_version
      AND version.author_user_id = ${userId}
      AND version.submission_status <> 'published'`.execute(transaction);
  const deletedVersions = await transaction
    .deleteFrom("arrowpush.reactionVersions")
    .where("authorUserId", "=", userId)
    .where("submissionStatus", "<>", "published")
    .returning("reactionId")
    .execute();
  return deletedVersions.map((deletedVersion) => deletedVersion.reactionId);
}

/** Delete those of `reactionIds` left with no version; how many went. */
async function deleteEmptiedReactions(
  transaction: DatabaseTransaction,
  reactionIds: readonly string[],
): Promise<number> {
  if (reactionIds.length === 0) {
    return 0;
  }
  const deletedReactions = await transaction
    .deleteFrom("arrowpush.reactions")
    .where("id", "in", [...new Set(reactionIds)])
    .where((expressions) =>
      expressions.not(
        expressions.exists(
          expressions
            .selectFrom("arrowpush.reactionVersions as version")
            .select("version.reactionId")
            .whereRef("version.reactionId", "=", "arrowpush.reactions.id"),
        ),
      ),
    )
    .returning("id")
    .execute();
  return deletedReactions.length;
}

/** Give every remaining row naming the user to the keeping owner; their published versions. */
async function giveRowsToOwner(
  transaction: DatabaseTransaction,
  userId: string,
  keepingOwnerId: string,
): Promise<number> {
  await transaction
    .updateTable("arrowpush.reviews")
    .set({ reviewerUserId: keepingOwnerId })
    .where("reviewerUserId", "=", userId)
    .execute();
  await transaction
    .updateTable("arrowpush.reactions")
    .set({ ownerUserId: keepingOwnerId })
    .where("ownerUserId", "=", userId)
    .execute();
  const keptVersions = await transaction
    .updateTable("arrowpush.reactionVersions")
    .set({ authorUserId: keepingOwnerId })
    .where("authorUserId", "=", userId)
    .executeTakeFirst();
  return Number(keptVersions.numUpdatedRows);
}

/** Delete the user's sign-in rows and access tokens, then the user. */
async function deleteUserRows(transaction: DatabaseTransaction, userId: string): Promise<void> {
  await transaction
    .deleteFrom("arrowpush.verifications")
    .where(sql<boolean>`strpos(identifier, ${userId}) > 0 OR strpos(value, ${userId}) > 0`)
    .execute();
  await transaction.deleteFrom("arrowpush.accessTokens").where("userId", "=", userId).execute();
  await transaction.deleteFrom("arrowpush.sessions").where("userId", "=", userId).execute();
  await transaction.deleteFrom("arrowpush.accounts").where("userId", "=", userId).execute();
  await transaction.deleteFrom("arrowpush.users").where("id", "=", userId).execute();
}

/** Delete `userId`'s account as the module comment says. */
export function deleteOwnAccount(
  database: ReactionDatabase,
  userId: string,
): Promise<AccountDeletionSummary> {
  return database.transaction().execute(async (transaction) => {
    const keepingOwnerId = await keepingOwnerFor(transaction, userId);
    const reactionIdsOfDeletedVersions = await deleteUnpublishedVersions(transaction, userId);
    const deletedReactionCount = await deleteEmptiedReactions(
      transaction,
      reactionIdsOfDeletedVersions,
    );
    const keptPublishedVersionCount = await giveRowsToOwner(transaction, userId, keepingOwnerId);
    await deleteUserRows(transaction, userId);
    return {
      deletedVersionCount: reactionIdsOfDeletedVersions.length,
      deletedReactionCount,
      keptPublishedVersionCount,
    };
  });
}
