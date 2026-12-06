/**
 * Tests for learnerReportReceiving.ts: the rate limit, the check, saving, then the GitHub issue
 * under the daily cap (docs/SPEC.md §5, "Feedback form"), on PGlite.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import {
  DATABASE_SETUP_TIMEOUT_MS,
  emptyAllTables,
  newMigratedDatabase,
} from "../../testSupport/temporaryDatabase.js";
import type {
  DatabaseConnection,
  ReactionDatabase,
} from "../reactionDatabase/model/databaseTables.js";
import { createAddressRateLimiter } from "../weeklyReturnCounters/addressRateLimit.js";
import type { IssueFetchFunction } from "./githubIssueOpening.js";
import { listLearnerReports, recordIssueNumber, saveLearnerReport } from "./learnerReportRows.js";
import {
  ISSUES_PER_UTC_DAY,
  LEARNER_REPORTS_PER_ADDRESS_PER_HOUR,
  type LearnerReportReceiver,
  type LearnerReportRequest,
  receiveLearnerReport,
} from "./learnerReportReceiving.js";

let connection: DatabaseConnection;
let database: ReactionDatabase;

beforeAll(async () => {
  connection = await newMigratedDatabase();
  database = connection.database;
}, DATABASE_SETUP_TIMEOUT_MS);

afterAll(async () => {
  await connection.close();
});

beforeEach(async () => {
  await emptyAllTables(connection);
});

const RECEIVED_AT = new Date("2026-12-06T12:00:00Z");
const VALID_BODY = { reportType: "bug", message: "The theme button does nothing" };

interface FakeGithub {
  readonly fetchFunction: IssueFetchFunction;
  readonly issueBodies: string[];
}

function fakeGithub(firstIssueNumber = 100): FakeGithub {
  const issueBodies: string[] = [];
  let nextIssueNumber = firstIssueNumber;
  const fetchFunction: IssueFetchFunction = (url, init) => {
    expect(url).toBe("https://api.github.com/repos/o/r/issues");
    issueBodies.push(init?.body as string);
    const answer = JSON.stringify({ number: nextIssueNumber });
    nextIssueNumber += 1;
    return Promise.resolve(new Response(answer, { status: 201 }));
  };
  return { fetchFunction, issueBodies };
}

function receiverWith(github: FakeGithub | null): LearnerReportReceiver {
  return {
    database,
    rateLimiter: createAddressRateLimiter(LEARNER_REPORTS_PER_ADDRESS_PER_HOUR),
    issueOpening:
      github === null
        ? null
        : { issueSettings: { repository: "o/r", token: "t" }, fetchFunction: github.fetchFunction },
    learnerSiteAddress: "https://arrowpushing.com",
  };
}

function requestOf(body: unknown, clientAddress = "203.0.113.5"): LearnerReportRequest {
  return { clientAddress, body, receivedAt: RECEIVED_AT };
}

describe("an accepted report", () => {
  test("is saved, an issue is opened and its number recorded and answered", async () => {
    const github = fakeGithub(100);
    const receipt = await receiveLearnerReport(receiverWith(github), requestOf(VALID_BODY));
    expect(receipt).toEqual({ receiptKind: "sent", issueNumber: 100 });
    const [saved] = await listLearnerReports(database, { limit: 5, beforeId: null });
    expect(saved).toMatchObject({ message: VALID_BODY.message, githubIssueNumber: 100 });
    expect(JSON.parse(github.issueBodies[0] ?? "{}")).toMatchObject({
      title: "[bug] The theme button does nothing",
    });
  });

  test("the issue names the saved report's id beside the screenshot", async () => {
    const github = fakeGithub();
    const screenshot = { dataUrl: "data:image/png;base64,AAAA" };
    await receiveLearnerReport(receiverWith(github), requestOf({ ...VALID_BODY, screenshot }));
    const [saved] = await listLearnerReports(database, { limit: 1, beforeId: null });
    const issue = JSON.parse(github.issueBodies[0] ?? "{}") as { body: string };
    expect(issue.body).toContain(`(report ${String(saved?.reportId)})`);
  });

  test("without issue settings it is only saved", async () => {
    const receipt = await receiveLearnerReport(receiverWith(null), requestOf(VALID_BODY));
    expect(receipt).toEqual({ receiptKind: "sent", issueNumber: null });
    expect(await listLearnerReports(database, { limit: 5, beforeId: null })).toHaveLength(1);
  });
});

describe("an accepted report when no issue is opened", () => {
  test("when GitHub fails it is still saved and still sent", async () => {
    const failingGithub: FakeGithub = {
      fetchFunction: () => Promise.reject(new Error("offline")),
      issueBodies: [],
    };
    const receipt = await receiveLearnerReport(receiverWith(failingGithub), requestOf(VALID_BODY));
    expect(receipt).toEqual({ receiptKind: "sent", issueNumber: null });
    const [saved] = await listLearnerReports(database, { limit: 1, beforeId: null });
    expect(saved?.githubIssueNumber).toBeNull();
  });

  test("past the day's issue cap it is saved with no issue", async () => {
    for (let index = 0; index < ISSUES_PER_UTC_DAY; index += 1) {
      const reportId = await saveLearnerReport(
        database,
        {
          reportType: "bug",
          message: "x",
          screenshotDataUrl: null,
          reactionContext: null,
          pageAddress: null,
        },
        RECEIVED_AT,
      );
      await recordIssueNumber(database, reportId, index + 1);
    }
    const github = fakeGithub();
    const receipt = await receiveLearnerReport(receiverWith(github), requestOf(VALID_BODY));
    expect(receipt).toEqual({ receiptKind: "sent", issueNumber: null });
    expect(github.issueBodies).toEqual([]);
  });
});

describe("reports not kept", () => {
  test("a refused body is answered with the reason and not saved", async () => {
    const receipt = await receiveLearnerReport(receiverWith(fakeGithub()), requestOf({}));
    expect(receipt).toMatchObject({ receiptKind: "refused" });
    expect(await listLearnerReports(database, { limit: 5, beforeId: null })).toEqual([]);
  });

  test("a filled honeypot is answered as sent, but nothing is saved or opened", async () => {
    const github = fakeGithub();
    const receipt = await receiveLearnerReport(
      receiverWith(github),
      requestOf({ ...VALID_BODY, website: "spam" }),
    );
    expect(receipt).toEqual({ receiptKind: "sent", issueNumber: null });
    expect(await listLearnerReports(database, { limit: 5, beforeId: null })).toEqual([]);
    expect(github.issueBodies).toEqual([]);
  });

  test("over the hourly limit for one address: rate limited; another still passes", async () => {
    const receiver = receiverWith(null);
    for (let index = 0; index < LEARNER_REPORTS_PER_ADDRESS_PER_HOUR; index += 1) {
      await receiveLearnerReport(receiver, requestOf(VALID_BODY));
    }
    expect(await receiveLearnerReport(receiver, requestOf(VALID_BODY))).toEqual({
      receiptKind: "rateLimited",
    });
    expect(await receiveLearnerReport(receiver, requestOf(VALID_BODY, "198.51.100.9"))).toEqual({
      receiptKind: "sent",
      issueNumber: null,
    });
  });
});
