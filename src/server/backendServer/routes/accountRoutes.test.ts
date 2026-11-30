/**
 * Tests for accountRoutes.ts end to end: DELETE /api/me deletes the signed-in user's own account
 * (docs/SPEC.md §6, "Account deletion"). The owner signs in with the fake GitHub, a contributor
 * with the fake Google. The reference is the route comment: a session and the server's own
 * Origin, the typed confirmation, the owner refused, the session cookie cleared.
 */
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { mintAccessToken } from "../../reactionDatabase/users/accessTokens.js";
import type { DatabaseConnection } from "../../reactionDatabase/model/databaseTables.js";
import { exampleReaction } from "../../../testSupport/reactionEdits.js";
import {
  OWNER_PROFILE,
  signInWithFakeGithub,
  signInWithFakeGoogle,
  TEST_BASE_URL,
  TEST_LEARNER_SITE_ADDRESS,
  testServerSettings,
} from "../../../testSupport/serverTesting.js";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  newMigratedDatabase,
} from "../../../testSupport/temporaryDatabase.js";
import { createServerApplication } from "./serverApplication.js";

const CONTRIBUTOR_EMAIL = "sam@example.com";

let connection: DatabaseConnection;
let application: ReturnType<typeof createServerApplication>;
let ownerCookie: string;
let contributorCookie: string;

beforeAll(async () => {
  connection = await newMigratedDatabase();
  application = createServerApplication({
    database: connection.database,
    settings: testServerSettings(),
    lintDocument: () => [],
    fetchFunction: () => Promise.resolve(new Response(null, { status: 204 })),
  });
}, DATABASE_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await connection.close();
});

beforeEach(async () => {
  await emptyAllTables(connection);
  ({ sessionCookieHeader: ownerCookie } = await signInWithFakeGithub(application, OWNER_PROFILE));
  ({ sessionCookieHeader: contributorCookie } = await signInWithFakeGoogle(application, {
    sub: "google-5",
    name: "Sam Lee",
    email: CONTRIBUTOR_EMAIL,
    emailVerified: true,
  }));
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function deleteAccountRequest(
  headers: Record<string, string>,
  body: unknown = { confirmation: "DELETE" },
): Response | Promise<Response> {
  return application.request(`${TEST_BASE_URL}/api/me`, {
    method: "DELETE",
    headers: { "content-type": "application/json", origin: TEST_BASE_URL, ...headers },
    body: JSON.stringify(body),
  });
}

async function userNames(): Promise<string[]> {
  const userRows = await connection.database
    .selectFrom("arrowpush.users")
    .select("name")
    .orderBy("name")
    .execute();
  return userRows.map((userRow) => userRow.name);
}

it("deletes the contributor's account and drafts, and clears the session cookie", async () => {
  const saveResponse = await application.request(
    `${TEST_BASE_URL}/api/reactions/sn2-hydroxide-bromomethane/draft`,
    {
      method: "PUT",
      headers: {
        "content-type": "application/json",
        origin: TEST_BASE_URL,
        cookie: contributorCookie,
      },
      body: JSON.stringify(exampleReaction("sn2-hydroxide-bromomethane.json")),
    },
  );
  expect(saveResponse.status).toBe(200);

  const response = await deleteAccountRequest({ cookie: contributorCookie });

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({
    deletedVersionCount: 1,
    deletedReactionCount: 1,
    keptPublishedVersionCount: 0,
  });
  const clearedCookies = response.headers.getSetCookie().join("\n");
  expect(clearedCookies).toMatch(/arrowpush\.session_token=;.*Max-Age=0/);
  expect(await userNames()).toEqual(["Owner Name"]);
  const meResponse = await application.request(`${TEST_BASE_URL}/api/me`, {
    headers: { cookie: contributorCookie },
  });
  expect(meResponse.status).toBe(401);
});

it("refuses the owner's own account with the reason", async () => {
  const response = await deleteAccountRequest({ cookie: ownerCookie });
  expect(response.status).toBe(403);
  expect(await response.json()).toMatchObject({ refusalCode: "owner-account-kept" });
  expect(await userNames()).toEqual(["Owner Name", "Sam Lee"]);
});

it("refuses without the typed confirmation", async () => {
  for (const body of [{}, { confirmation: "delete" }, { confirmation: "DELETE " }]) {
    const response = await deleteAccountRequest({ cookie: contributorCookie }, body);
    expect(response.status).toBe(400);
  }
  expect(await userNames()).toEqual(["Owner Name", "Sam Lee"]);
});

it("deletes only the session's own user, whatever the body names", async () => {
  const ownerRow = await connection.database
    .selectFrom("arrowpush.users")
    .select("id")
    .where("name", "=", "Owner Name")
    .executeTakeFirstOrThrow();
  const response = await deleteAccountRequest(
    { cookie: contributorCookie },
    { confirmation: "DELETE", userId: ownerRow.id },
  );
  expect(response.status).toBe(200);
  expect(await userNames()).toEqual(["Owner Name"]);
});

it("needs a session: none is 401, an access token 403", async () => {
  expect((await deleteAccountRequest({})).status).toBe(401);
  const { plainToken } = await mintAccessToken(connection.database, {
    userEmail: CONTRIBUTOR_EMAIL,
    tokenName: "drafting",
    lifetimeDays: 30,
    now: new Date(),
  });
  const tokenResponse = await deleteAccountRequest({ authorization: `Bearer ${plainToken}` });
  expect(tokenResponse.status).toBe(403);
  expect(await userNames()).toEqual(["Owner Name", "Sam Lee"]);
});

it("refuses a request from another origin, or with none", async () => {
  for (const origin of [TEST_LEARNER_SITE_ADDRESS, "https://elsewhere.example", ""]) {
    const response = await deleteAccountRequest({ cookie: contributorCookie, origin });
    expect(response.status).toBe(403);
  }
  expect(await userNames()).toEqual(["Owner Name", "Sam Lee"]);
});
