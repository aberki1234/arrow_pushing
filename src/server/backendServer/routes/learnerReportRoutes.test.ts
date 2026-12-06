/**
 * Tests for learnerReportRoutes.ts through the whole server (docs/SPEC.md §5, "Feedback form"):
 * who may send a learner report, the answers, and the owner's list and delete.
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
import { LEARNER_REPORTS_PER_ADDRESS_PER_HOUR } from "../../learnerReportStore/learnerReportReceiving.js";
import { createServerApplication } from "./serverApplication.js";
import { LEARNER_REPORT_ROUTE } from "./learnerReportRoutes.js";
import type { FetchFunction } from "../settings/serverDependencies.js";

let connection: DatabaseConnection;
let application: ReturnType<typeof createServerApplication>;
let githubRequests: string[];

/** A fake GitHub opening issue 42 for every request. */
const fakeGithubFetch: FetchFunction = (url) => {
  githubRequests.push(url);
  return Promise.resolve(new Response(JSON.stringify({ number: 42 }), { status: 201 }));
};

function newApplication(
  learnerSiteAddress: string | null = TEST_LEARNER_SITE_ADDRESS,
): ReturnType<typeof createServerApplication> {
  return createServerApplication({
    database: connection.database,
    settings: testServerSettings({ learnerSiteAddress }),
    lintDocument: () => [],
    fetchFunction: fakeGithubFetch,
  });
}

beforeAll(async () => {
  connection = await newMigratedDatabase();
  application = newApplication();
}, DATABASE_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await connection.close();
});

beforeEach(async () => {
  githubRequests = [];
  await emptyAllTables(connection);
});

const VALID_REPORT = { reportType: "bug", message: "The theme button does nothing" };

async function sendReport(
  body: unknown,
  options: { origin?: string; clientAddress?: string; app?: typeof application } = {},
): Promise<Response> {
  return (options.app ?? application).request(`${TEST_BASE_URL}${LEARNER_REPORT_ROUTE}`, {
    method: "POST",
    headers: {
      origin: options.origin ?? TEST_LEARNER_SITE_ADDRESS,
      "content-type": "text/plain",
      "cf-connecting-ip": options.clientAddress ?? "203.0.113.7",
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

async function ownerCookie(): Promise<string> {
  return (await signInWithFakeGithub(application, OWNER_PROFILE)).sessionCookieHeader;
}

describe("POST /api/feedback", () => {
  it("saves it, opens the issue, answers its address (201), readable by the site", async () => {
    const response = await sendReport(VALID_REPORT);
    expect(response.status).toBe(201);
    expect(response.headers.get("access-control-allow-origin")).toBe(TEST_LEARNER_SITE_ADDRESS);
    expect(await response.json()).toEqual({
      issueAddress: "https://github.com/owner/learner-site/issues/42",
    });
    expect(githubRequests).toEqual(["https://api.github.com/repos/owner/learner-site/issues"]);
  });

  it("refuses a bad report (400) with the reason", async () => {
    const response = await sendReport({ reportType: "bug", message: "" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "message is required" });
  });

  it("refuses a body that is not JSON (400)", async () => {
    expect((await sendReport("not json")).status).toBe(400);
  });

  it("refuses another site (403), and every report without the site's address", async () => {
    expect((await sendReport(VALID_REPORT, { origin: "https://evil.example" })).status).toBe(403);
    expect((await sendReport(VALID_REPORT, { app: newApplication(null) })).status).toBe(403);
  });

  it("refuses an address over the hourly limit (429)", async () => {
    const rateLimited = newApplication();
    for (let i = 0; i < LEARNER_REPORTS_PER_ADDRESS_PER_HOUR; i += 1) {
      await sendReport({}, { app: rateLimited, clientAddress: "198.51.100.9" });
    }
    const overLimit = await sendReport(VALID_REPORT, {
      app: rateLimited,
      clientAddress: "198.51.100.9",
    });
    expect(overLimit.status).toBe(429);
  });
});

describe("the owner's learner reports", () => {
  it("lists reports newest first for the owner, with the issue number", async () => {
    await sendReport(VALID_REPORT);
    const response = await application.request(`${TEST_BASE_URL}/api/learner-reports`, {
      headers: { cookie: await ownerCookie() },
    });
    expect(response.status).toBe(200);
    const { learnerReports } = (await response.json()) as {
      learnerReports: Record<string, unknown>[];
    };
    expect(learnerReports).toEqual([
      expect.objectContaining({
        message: VALID_REPORT.message,
        githubIssueNumber: 42,
        issueAddress: "https://github.com/owner/learner-site/issues/42",
      }),
    ]);
  });

  it("deletes a report (204), then finds none (404)", async () => {
    await sendReport(VALID_REPORT);
    const cookie = await ownerCookie();
    const [stored] = await connection.database
      .selectFrom("arrowpush.learnerReports")
      .select("id")
      .execute();
    const address = `${TEST_BASE_URL}/api/learner-reports/${String(stored?.id)}`;
    const deleting = { method: "DELETE", headers: { cookie, origin: TEST_BASE_URL } };
    expect((await application.request(address, deleting)).status).toBe(204);
    expect((await application.request(address, deleting)).status).toBe(404);
  });

  it("refuses a contributor (403) and anyone signed out (401)", async () => {
    const { sessionCookieHeader } = await signInWithFakeGoogle(application, {
      sub: "google-5",
      name: "Sam Lee",
      email: "sam@example.com",
      emailVerified: true,
    });
    const listAddress = `${TEST_BASE_URL}/api/learner-reports`;
    const asContributor = await application.request(listAddress, {
      headers: { cookie: sessionCookieHeader },
    });
    expect(asContributor.status).toBe(403);
    expect((await application.request(listAddress)).status).toBe(401);
  });
});
