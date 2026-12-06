/**
 * Tests for weeklyReturnRoutes.ts through the whole server (docs/SPEC.md §5, "Weekly return
 * ping"): who may send a ping, the answers, and the owner-only counts. Pings are for the current
 * UTC week, worked out the same way the device does (utcIsoWeekOf).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { DatabaseConnection } from "../../reactionDatabase/model/databaseTables.js";
import {
  OWNER_PROFILE,
  TEST_BASE_URL,
  TEST_LEARNER_SITE_ADDRESS,
  signInWithFakeGithub,
  signInWithFakeGoogle,
  testServerSettings,
} from "../../../testSupport/serverTesting.js";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  newMigratedDatabase,
} from "../../../testSupport/temporaryDatabase.js";
import { utcIsoWeekOf } from "../../../core/weeklyReturn/utcIsoWeeks.js";
import { PINGS_PER_ADDRESS_PER_HOUR } from "../../weeklyReturnCounters/addressRateLimit.js";
import { createServerApplication } from "./serverApplication.js";
import { WEEKLY_RETURN_PING_ROUTE, crossSiteRequestAllowed } from "./weeklyReturnRoutes.js";

let connection: DatabaseConnection;
let application: ReturnType<typeof createServerApplication>;

function newApplication(learnerSiteAddress: string | null): typeof application {
  return createServerApplication({
    database: connection.database,
    settings: testServerSettings({ learnerSiteAddress }),
    lintDocument: () => [],
    fetchFunction: () => Promise.reject(new Error("unused")),
  });
}

beforeAll(async () => {
  connection = await newMigratedDatabase();
  application = newApplication(TEST_LEARNER_SITE_ADDRESS);
}, DATABASE_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await connection.close();
});

beforeEach(async () => {
  await emptyAllTables(connection);
});

function firstWeekPing(): Record<string, unknown> {
  const thisWeek = utcIsoWeekOf(new Date());
  return { isoWeek: thisWeek, playedInPreviousWeek: false, firstPlayedWeek: thisWeek };
}

async function sendPing(
  body: unknown,
  options: { origin?: string; clientAddress?: string; app?: typeof application } = {},
): Promise<Response> {
  return (options.app ?? application).request(`${TEST_BASE_URL}${WEEKLY_RETURN_PING_ROUTE}`, {
    method: "POST",
    headers: {
      origin: options.origin ?? TEST_LEARNER_SITE_ADDRESS,
      "content-type": "text/plain",
      "cf-connecting-ip": options.clientAddress ?? "203.0.113.7",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

describe("the cross-site check", () => {
  it("lets the learner site through to the ping and feedback routes only", () => {
    const learner = TEST_LEARNER_SITE_ADDRESS;
    expect(crossSiteRequestAllowed(learner, WEEKLY_RETURN_PING_ROUTE, TEST_BASE_URL, learner)).toBe(
      true,
    );
    expect(crossSiteRequestAllowed(learner, "/api/feedback", TEST_BASE_URL, learner)).toBe(true);
    expect(crossSiteRequestAllowed(learner, "/api/reactions/x/draft", TEST_BASE_URL, learner)).toBe(
      false,
    );
    expect(crossSiteRequestAllowed(TEST_BASE_URL, "/api/anything", TEST_BASE_URL, learner)).toBe(
      true,
    );
    expect(
      crossSiteRequestAllowed(
        "https://evil.example",
        WEEKLY_RETURN_PING_ROUTE,
        TEST_BASE_URL,
        learner,
      ),
    ).toBe(false);
    expect(crossSiteRequestAllowed(learner, WEEKLY_RETURN_PING_ROUTE, TEST_BASE_URL, null)).toBe(
      false,
    );
  });
});

describe("POST /api/weekly-return-ping", () => {
  it("counts a valid ping from the learner site (204), readable by it (CORS)", async () => {
    const response = await sendPing(firstWeekPing());
    expect(response.status).toBe(204);
    expect(response.headers.get("access-control-allow-origin")).toBe(TEST_LEARNER_SITE_ADDRESS);
    const counted = await connection.database
      .selectFrom("arrowpush.weeklyReturnPingCounts")
      .select("pingCount")
      .execute();
    expect(counted).toEqual([{ pingCount: 1 }]);
  });

  it("refuses an impossible ping (400) and counts nothing but the refusal", async () => {
    const response = await sendPing({ ...firstWeekPing(), deviceId: "x" });
    expect(response.status).toBe(400);
    expect(response.headers.get("access-control-allow-origin")).toBe(TEST_LEARNER_SITE_ADDRESS);
    const counted = await connection.database
      .selectFrom("arrowpush.weeklyReturnPingCounts")
      .selectAll()
      .execute();
    expect(counted).toEqual([]);
  });

  it("refuses a body that is not JSON (400)", async () => {
    expect((await sendPing("not json")).status).toBe(400);
  });
});

describe("POST /api/weekly-return-ping refusals", () => {
  it("refuses a ping from any other site (403)", async () => {
    const response = await sendPing(firstWeekPing(), { origin: "https://evil.example" });
    expect(response.status).toBe(403);
  });

  it("accepts nothing when the learner site's address is not set", async () => {
    const withoutLearnerSite = newApplication(null);
    const response = await sendPing(firstWeekPing(), { app: withoutLearnerSite });
    // The cross-site check refuses the learner site's origin before any route is reached.
    expect(response.status).toBe(403);
    const counted = await connection.database
      .selectFrom("arrowpush.weeklyReturnPingCounts")
      .selectAll()
      .execute();
    expect(counted).toEqual([]);
  });

  it("refuses an address over the limit (429); other addresses still get through", async () => {
    const rateLimited = newApplication(TEST_LEARNER_SITE_ADDRESS);
    for (let i = 0; i < PINGS_PER_ADDRESS_PER_HOUR; i += 1) {
      await sendPing({ junk: i }, { app: rateLimited, clientAddress: "198.51.100.9" });
    }
    const overLimit = await sendPing(firstWeekPing(), {
      app: rateLimited,
      clientAddress: "198.51.100.9",
    });
    expect(overLimit.status).toBe(429);
    const otherAddress = await sendPing(firstWeekPing(), {
      app: rateLimited,
      clientAddress: "198.51.100.10",
    });
    expect(otherAddress.status).toBe(204);
  });
});

describe("GET /api/weekly-return", () => {
  it("gives the owner the counters and the current week", async () => {
    await sendPing(firstWeekPing());
    const { sessionCookieHeader } = await signInWithFakeGithub(application, OWNER_PROFILE);
    const response = await application.request(`${TEST_BASE_URL}/api/weekly-return`, {
      headers: { cookie: sessionCookieHeader },
    });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      pingCounters: [{ ...firstWeekPing(), arrival: "not_reported", pingCount: 1 }],
      refusalCounters: [],
      currentIsoWeek: utcIsoWeekOf(new Date()),
    });
  });

  it("refuses a contributor (403) and anyone signed out (401)", async () => {
    const { sessionCookieHeader } = await signInWithFakeGoogle(application, {
      sub: "google-5",
      name: "Sam Lee",
      email: "sam@example.com",
      emailVerified: true,
    });
    const asContributor = await application.request(`${TEST_BASE_URL}/api/weekly-return`, {
      headers: { cookie: sessionCookieHeader },
    });
    expect(asContributor.status).toBe(403);
    expect((await application.request(`${TEST_BASE_URL}/api/weekly-return`)).status).toBe(401);
  });
});
