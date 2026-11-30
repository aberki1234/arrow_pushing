/**
 * Tests for accountDeletion.ts: a signed-in user deletes their own account (docs/SPEC.md §6,
 * "Account deletion"). The reference is that entry: the user's sign-in rows, access tokens and
 * unpublished versions go; their published versions stay, unchanged, credited as published; every
 * other row naming them is given to the site owner; all in one transaction; the owner's own
 * account is refused.
 */
import { sql } from "kysely";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  insertUser,
  newMigratedDatabase,
} from "../../../testSupport/temporaryDatabase.js";
import type {
  DatabaseConnection,
  ReactionDatabase,
  SubmissionStatus,
} from "../model/databaseTables.js";
import { ReactionDatabaseError } from "../model/reactionDatabaseErrors.js";
import { deleteOwnAccount } from "./accountDeletion.js";

let connection: DatabaseConnection;
let database: ReactionDatabase;
let ownerUserId: string;
let leavingUserId: string;
let otherUserId: string;

const LEAVING_EMAIL = "Sam-Lee@example.com";
const LICENCE_AGREED_AT = new Date("2026-11-01T10:00:00Z");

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
  leavingUserId = await insertUser(connection, "Sam Lee", "contributor");
  otherUserId = await insertUser(connection, "Ana Ortiz", "reviewer");
});

async function insertReaction(reactionSlug: string, reactionOwnerId: string): Promise<string> {
  const reaction = await database
    .insertInto("arrowpush.reactions")
    .values({ reactionSlug, ownerUserId: reactionOwnerId })
    .returning("id")
    .executeTakeFirstOrThrow();
  return reaction.id;
}

async function insertVersion(
  reactionId: string,
  version: { number: number; status: SubmissionStatus; authorUserId: string },
): Promise<void> {
  await database
    .insertInto("arrowpush.reactionVersions")
    .values({
      reactionId,
      reactionVersion: version.number,
      submissionStatus: version.status,
      reactionDocument: JSON.stringify({ authors: ["Sam Lee"], reactionVersion: version.number }),
      formatVersion: 1,
      authorUserId: version.authorUserId,
      licenceAgreedAt: version.status === "published" ? LICENCE_AGREED_AT : null,
    })
    .execute();
}

async function insertReview(
  reactionId: string,
  reactionVersion: number,
  reviewerUserId: string,
): Promise<void> {
  await database
    .insertInto("arrowpush.reviews")
    .values({
      reactionId,
      reactionVersion,
      reviewerUserId,
      reviewDecision: "changes_requested",
      comment: "Add a hint",
    })
    .execute();
}

async function insertSignInRows(userId: string, email: string): Promise<void> {
  const now = new Date(Date.now() + 86_400_000);
  await database
    .insertInto("arrowpush.sessions")
    .values({ token: `session-${userId}`, userId, expiresAt: now, updatedAt: now })
    .execute();
  await database
    .insertInto("arrowpush.accounts")
    .values({ accountId: `g-${userId}`, providerId: "google", userId, updatedAt: now })
    .execute();
  await database
    .insertInto("arrowpush.accessTokens")
    .values({ userId, tokenName: "drafting", tokenSha256: `sha-${userId}`, expiresAt: now })
    .execute();
  await database
    .insertInto("arrowpush.verifications")
    .values([
      { identifier: `link-${userId}`, value: "{}", expiresAt: now },
      {
        identifier: "oauth-state",
        value: JSON.stringify({ link: { email, userId } }),
        expiresAt: now,
      },
    ])
    .execute();
}

async function countRows(tableName: string, userId: string): Promise<number> {
  const counted = await sql<{ rowCount: number }>`
    SELECT count(*)::int AS row_count FROM ${sql.table(`arrowpush.${tableName}`)}
    WHERE user_id = ${userId}`.execute(database);
  return counted.rows[0]?.rowCount ?? 0;
}

async function expectRefusal(pending: Promise<unknown>, refusalCode: string): Promise<void> {
  const refusal: unknown = await pending.then(
    () => undefined,
    (error: unknown) => error,
  );
  expect(refusal).toBeInstanceOf(ReactionDatabaseError);
  expect((refusal as ReactionDatabaseError).refusalCode).toBe(refusalCode);
}

async function userExists(userId: string): Promise<boolean> {
  const userRow = await database
    .selectFrom("arrowpush.users")
    .select("id")
    .where("id", "=", userId)
    .executeTakeFirst();
  return userRow !== undefined;
}

describe("refusals", () => {
  it("refuses the site owner's own account and changes nothing", async () => {
    await expectRefusal(deleteOwnAccount(database, ownerUserId), "owner-account-kept");
    expect(await userExists(ownerUserId)).toBe(true);
  });

  it("refuses an unknown user", async () => {
    await expectRefusal(
      deleteOwnAccount(database, "00000000-0000-4000-8000-000000000000"),
      "user-not-found",
    );
  });

  it("refuses while the site has no owner to keep the published work", async () => {
    await database.deleteFrom("arrowpush.users").where("id", "=", ownerUserId).execute();
    await expectRefusal(deleteOwnAccount(database, leavingUserId), "no-site-owner");
    expect(await userExists(leavingUserId)).toBe(true);
  });
});

describe("the sign-in rows", () => {
  it("deletes the user, their sessions, accounts, access tokens and verifications", async () => {
    await insertSignInRows(leavingUserId, LEAVING_EMAIL);
    await insertSignInRows(otherUserId, "Ana-Ortiz@example.com");
    await deleteOwnAccount(database, leavingUserId);
    expect(await userExists(leavingUserId)).toBe(false);
    for (const tableName of ["sessions", "accounts", "access_tokens"]) {
      expect(await countRows(tableName, leavingUserId)).toBe(0);
      expect(await countRows(tableName, otherUserId)).toBe(1);
    }
    const verifications = await database
      .selectFrom("arrowpush.verifications")
      .select(["identifier", "value"])
      .execute();
    expect(verifications.map((verification) => verification.identifier).sort()).toEqual([
      `link-${otherUserId}`,
      "oauth-state",
    ]);
    expect(verifications.some((verification) => verification.value.includes(leavingUserId))).toBe(
      false,
    );
  });
});

describe("the user's reactions", () => {
  it("deletes their unpublished versions with their reviews, and emptied reactions", async () => {
    const newReactionId = await insertReaction("new-one", leavingUserId);
    await insertVersion(newReactionId, {
      number: 1,
      status: "submitted",
      authorUserId: leavingUserId,
    });
    await insertReview(newReactionId, 1, otherUserId);
    const improvedId = await insertReaction("improved", otherUserId);
    await insertVersion(improvedId, { number: 1, status: "published", authorUserId: otherUserId });
    await insertVersion(improvedId, {
      number: 2,
      status: "changes_requested",
      authorUserId: leavingUserId,
    });
    await insertReview(improvedId, 2, ownerUserId);

    const summary = await deleteOwnAccount(database, leavingUserId);

    expect(summary).toEqual({
      deletedVersionCount: 2,
      deletedReactionCount: 1,
      keptPublishedVersionCount: 0,
    });
    const reactions = await database
      .selectFrom("arrowpush.reactions")
      .select("reactionSlug")
      .execute();
    expect(reactions).toEqual([{ reactionSlug: "improved" }]);
    const versions = await database
      .selectFrom("arrowpush.reactionVersions")
      .select(["reactionVersion", "submissionStatus"])
      .execute();
    expect(versions).toEqual([{ reactionVersion: 1, submissionStatus: "published" }]);
    expect(await database.selectFrom("arrowpush.reviews").select("id").execute()).toEqual([]);
  });
});

describe("what stays, given to the owner", () => {
  it("keeps their published versions unchanged, and gives them to the owner", async () => {
    const reactionId = await insertReaction("published-one", leavingUserId);
    await insertVersion(reactionId, {
      number: 1,
      status: "published",
      authorUserId: leavingUserId,
    });
    await insertVersion(reactionId, { number: 2, status: "draft", authorUserId: leavingUserId });
    const before = await database
      .selectFrom("arrowpush.reactionVersions")
      .selectAll()
      .where("reactionVersion", "=", 1)
      .executeTakeFirstOrThrow();

    const summary = await deleteOwnAccount(database, leavingUserId);

    expect(summary).toEqual({
      deletedVersionCount: 1,
      deletedReactionCount: 0,
      keptPublishedVersionCount: 1,
    });
    const after = await database
      .selectFrom("arrowpush.reactionVersions")
      .selectAll()
      .executeTakeFirstOrThrow();
    expect(after).toEqual({ ...before, authorUserId: ownerUserId });
    expect(after.reactionDocument).toEqual({ authors: ["Sam Lee"], reactionVersion: 1 });
    expect(after.licenceAgreedAt).toEqual(LICENCE_AGREED_AT);
    const reaction = await database
      .selectFrom("arrowpush.reactions")
      .select("ownerUserId")
      .executeTakeFirstOrThrow();
    expect(reaction.ownerUserId).toBe(ownerUserId);
  });
});

describe("reactions they own", () => {
  it("leaves someone else's draft of one, and gives the reaction to the owner", async () => {
    const reactionId = await insertReaction("theirs-first", leavingUserId);
    await insertVersion(reactionId, {
      number: 1,
      status: "published",
      authorUserId: leavingUserId,
    });
    await insertVersion(reactionId, { number: 2, status: "draft", authorUserId: otherUserId });
    await deleteOwnAccount(database, leavingUserId);
    const versions = await database
      .selectFrom("arrowpush.reactionVersions")
      .select(["reactionVersion", "authorUserId"])
      .orderBy("reactionVersion")
      .execute();
    expect(versions).toEqual([
      { reactionVersion: 1, authorUserId: ownerUserId },
      { reactionVersion: 2, authorUserId: otherUserId },
    ]);
  });
});

describe("reviews they wrote", () => {
  it("gives the reviews they wrote on others' versions to the owner", async () => {
    const reactionId = await insertReaction("reviewed", otherUserId);
    await insertVersion(reactionId, { number: 1, status: "published", authorUserId: otherUserId });
    await insertReview(reactionId, 1, leavingUserId);
    await deleteOwnAccount(database, leavingUserId);
    const reviews = await database
      .selectFrom("arrowpush.reviews")
      .select(["reviewerUserId", "comment"])
      .execute();
    expect(reviews).toEqual([{ reviewerUserId: ownerUserId, comment: "Add a hint" }]);
  });
});

describe("one transaction", () => {
  it("changes nothing when any part fails", async () => {
    await insertSignInRows(leavingUserId, LEAVING_EMAIL);
    const reactionId = await insertReaction("kept-on-failure", leavingUserId);
    await insertVersion(reactionId, { number: 1, status: "draft", authorUserId: leavingUserId });
    await connection.runSqlScript(`
      CREATE FUNCTION arrowpush.fail_user_deletion() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN RAISE EXCEPTION 'deleting users fails in this test'; END $$;
      CREATE TRIGGER fail_user_deletion BEFORE DELETE ON arrowpush.users
        FOR EACH ROW EXECUTE FUNCTION arrowpush.fail_user_deletion();`);
    try {
      await expect(deleteOwnAccount(database, leavingUserId)).rejects.toThrow(/fails in this test/);
    } finally {
      await connection.runSqlScript(`
        DROP TRIGGER fail_user_deletion ON arrowpush.users;
        DROP FUNCTION arrowpush.fail_user_deletion();`);
    }
    expect(await userExists(leavingUserId)).toBe(true);
    expect(await countRows("sessions", leavingUserId)).toBe(1);
    expect(await countRows("access_tokens", leavingUserId)).toBe(1);
    const versions = await database
      .selectFrom("arrowpush.reactionVersions")
      .select("authorUserId")
      .execute();
    expect(versions).toEqual([{ authorUserId: leavingUserId }]);
  });
});
