/**
 * Tests for draftDeletion.ts: deleting one's unpublished version (docs/SPEC.md §6,
 * "Contributors", deleting a draft).
 */
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { exampleReaction } from "../../../testSupport/reactionEdits.js";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  insertUser,
  newMigratedDatabase,
} from "../../../testSupport/temporaryDatabase.js";
import type { DatabaseConnection, ReactionDatabase } from "../model/databaseTables.js";
import { ReactionDatabaseError } from "../model/reactionDatabaseErrors.js";
import { deleteUnpublishedVersion } from "./draftDeletion.js";
import { findReaction, saveDraft, startNextVersion } from "./reactionVersions.js";

let connection: DatabaseConnection;
let database: ReactionDatabase;
let ownerUserId: string;
let contributorUserId: string;

beforeAll(async () => {
  connection = await newMigratedDatabase();
  database = connection.database;
}, DATABASE_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await connection.close();
});

beforeEach(async () => {
  await emptyAllTables(connection);
  ownerUserId = await insertUser(connection, "Owner Name");
  contributorUserId = await insertUser(connection, "Sam Lee", "contributor");
});

const SN2_SLUG = "sn2-hydroxide-bromomethane";

function sn2Document(): Record<string, unknown> {
  return exampleReaction("sn2-hydroxide-bromomethane.json");
}

async function setStatus(submissionStatus: string): Promise<void> {
  await sql`UPDATE arrowpush.reaction_versions SET submission_status = ${submissionStatus},
              content_hash = CASE WHEN ${submissionStatus} = 'published' THEN 'hash' END,
              published_at = CASE WHEN ${submissionStatus} = 'published' THEN now() END
            WHERE submission_status <> 'published'`.execute(database);
}

async function addReviewOfNewestVersion(reviewerUserId: string): Promise<void> {
  await sql`INSERT INTO arrowpush.reviews (reaction_id, reaction_version, reviewer_user_id,
              review_decision, comment)
            SELECT reaction_id, max(reaction_version), ${reviewerUserId}, 'changes_requested',
              'more hints' FROM arrowpush.reaction_versions GROUP BY reaction_id`.execute(database);
}

async function reviewCount(): Promise<number> {
  const counted = await sql<{
    reviewCount: number;
  }>`SELECT count(*)::int AS review_count FROM arrowpush.reviews`.execute(database);
  return counted.rows[0]?.reviewCount ?? 0;
}

async function expectRefusal(pending: Promise<unknown>, refusalCode: string): Promise<void> {
  const refusal: unknown = await pending.then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(refusal).toBeInstanceOf(ReactionDatabaseError);
  expect((refusal as ReactionDatabaseError).refusalCode).toBe(refusalCode);
}

describe("deleting a reaction's only version", () => {
  it("removes the reaction, so its slug is free again", async () => {
    await saveDraft(database, sn2Document(), contributorUserId);

    const deletion = await deleteUnpublishedVersion(database, SN2_SLUG, contributorUserId);

    expect(deletion).toEqual({
      reactionSlug: SN2_SLUG,
      deletedReactionVersion: 1,
      isReactionDeleted: true,
    });
    expect(await findReaction(database, SN2_SLUG)).toBeUndefined();
    await saveDraft(database, sn2Document(), ownerUserId);
    expect((await findReaction(database, SN2_SLUG))?.ownerUserId).toBe(ownerUserId);
  });

  it.each(["submitted", "changes_requested"])("deletes a version %s too", async (status) => {
    await saveDraft(database, sn2Document(), contributorUserId);
    await setStatus(status);

    await deleteUnpublishedVersion(database, SN2_SLUG, contributorUserId);

    expect(await findReaction(database, SN2_SLUG)).toBeUndefined();
  });

  it("deletes the reviews of the deleted version with it", async () => {
    await saveDraft(database, sn2Document(), contributorUserId);
    await setStatus("changes_requested");
    await addReviewOfNewestVersion(ownerUserId);

    await deleteUnpublishedVersion(database, SN2_SLUG, contributorUserId);

    expect(await reviewCount()).toBe(0);
  });
});

describe("deleting a next version", () => {
  it("leaves the published versions, the newest of them newest again", async () => {
    await saveDraft(database, sn2Document(), ownerUserId);
    await setStatus("published");
    await startNextVersion(database, SN2_SLUG, contributorUserId);

    const deletion = await deleteUnpublishedVersion(database, SN2_SLUG, contributorUserId);

    expect(deletion).toEqual({
      reactionSlug: SN2_SLUG,
      deletedReactionVersion: 2,
      isReactionDeleted: false,
    });
    const reaction = await findReaction(database, SN2_SLUG);
    expect(reaction?.newestReactionVersion).toBe(1);
    expect(reaction?.newestSubmissionStatus).toBe("published");
  });

  it("keeps the reviews of earlier versions", async () => {
    await saveDraft(database, sn2Document(), contributorUserId);
    await setStatus("submitted");
    await addReviewOfNewestVersion(ownerUserId);
    await setStatus("published");
    await startNextVersion(database, SN2_SLUG, contributorUserId);

    await deleteUnpublishedVersion(database, SN2_SLUG, contributorUserId);

    expect(await reviewCount()).toBe(1);
  });
});

describe("refusals", () => {
  it("refuses an unknown slug", async () => {
    await expectRefusal(
      deleteUnpublishedVersion(database, "no-such-reaction", ownerUserId),
      "reaction-not-found",
    );
  });

  it("refuses when every version is published", async () => {
    await saveDraft(database, sn2Document(), ownerUserId);
    await setStatus("published");

    await expectRefusal(
      deleteUnpublishedVersion(database, SN2_SLUG, ownerUserId),
      "no-unpublished-version",
    );
    expect((await findReaction(database, SN2_SLUG))?.newestReactionVersion).toBe(1);
  });

  it("refuses someone else's unpublished version, even the site owner", async () => {
    await saveDraft(database, sn2Document(), contributorUserId);

    await expectRefusal(
      deleteUnpublishedVersion(database, SN2_SLUG, ownerUserId),
      "not-version-author",
    );
    expect(await findReaction(database, SN2_SLUG)).toBeDefined();
  });

  it("refuses a blocked user", async () => {
    await saveDraft(database, sn2Document(), contributorUserId);
    await sql`UPDATE arrowpush.users SET site_role = 'blocked'
              WHERE id = ${contributorUserId}`.execute(database);

    await expectRefusal(
      deleteUnpublishedVersion(database, SN2_SLUG, contributorUserId),
      "not-allowed",
    );
  });
});
