/**
 * Tests for learnerReportRows.ts: learner reports in Postgres (migration 0008), on PGlite.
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
import type { LearnerReport } from "../../core/learnerReports/learnerReportCheck.js";
import {
  countIssuesOpenedOnUtcDay,
  deleteLearnerReport,
  listLearnerReports,
  recordIssueNumber,
  saveLearnerReport,
} from "./learnerReportRows.js";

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

const reactionReport: LearnerReport = {
  reportType: "reaction",
  message: "Step 2 is wrong",
  screenshotDataUrl: "data:image/png;base64,AAAA",
  reactionContext: {
    reactionSlug: "nitration-of-benzene",
    versionNumber: 3,
    mode: "practice",
    stepNumber: 2,
    stepCount: 4,
  },
  pageAddress: "#/practice",
};

const bareReport: LearnerReport = {
  reportType: "bug",
  message: "The theme button does nothing",
  screenshotDataUrl: null,
  reactionContext: null,
  pageAddress: null,
};

describe("saving and listing", () => {
  test("a saved report is listed with everything it was sent with", async () => {
    const receivedAt = new Date("2026-12-06T10:00:00Z");
    const reportId = await saveLearnerReport(database, reactionReport, receivedAt);
    expect(await listLearnerReports(database, { limit: 50, beforeId: null })).toEqual([
      { reportId, ...reactionReport, githubIssueNumber: null, receivedAt },
    ]);
  });

  test("newest first, at most the limit, and the next page before a report id", async () => {
    const ids = [];
    for (const hour of [8, 9, 10]) {
      ids.push(
        await saveLearnerReport(database, bareReport, new Date(Date.UTC(2026, 11, 6, hour))),
      );
    }
    const firstPage = await listLearnerReports(database, { limit: 2, beforeId: null });
    expect(firstPage.map((row) => row.reportId)).toEqual([ids[2], ids[1]]);
    const secondPage = await listLearnerReports(database, { limit: 2, beforeId: ids[1] ?? 0 });
    expect(secondPage.map((row) => row.reportId)).toEqual([ids[0]]);
  });
});

describe("the issue number", () => {
  test("is recorded on the report", async () => {
    const reportId = await saveLearnerReport(database, bareReport, new Date());
    await recordIssueNumber(database, reportId, 123);
    const [listed] = await listLearnerReports(database, { limit: 1, beforeId: null });
    expect(listed?.githubIssueNumber).toBe(123);
  });

  test("issues opened on a UTC day: only reports of that day with an issue", async () => {
    const yesterday = await saveLearnerReport(
      database,
      bareReport,
      new Date("2026-12-05T23:59:59Z"),
    );
    const withIssue = await saveLearnerReport(
      database,
      bareReport,
      new Date("2026-12-06T00:00:00Z"),
    );
    await saveLearnerReport(database, bareReport, new Date("2026-12-06T12:00:00Z"));
    await recordIssueNumber(database, yesterday, 1);
    await recordIssueNumber(database, withIssue, 2);
    expect(await countIssuesOpenedOnUtcDay(database, new Date("2026-12-06T18:00:00Z"))).toBe(1);
  });
});

describe("deleting", () => {
  test("removes the report; a second delete finds nothing", async () => {
    const reportId = await saveLearnerReport(database, reactionReport, new Date());
    expect(await deleteLearnerReport(database, reportId)).toBe(true);
    expect(await listLearnerReports(database, { limit: 50, beforeId: null })).toEqual([]);
    expect(await deleteLearnerReport(database, reportId)).toBe(false);
  });
});
