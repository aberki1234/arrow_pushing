/**
 * Learner reports in Postgres (docs/SPEC.md §5, "Feedback form"; table from migration 0008).
 *
 * Rules
 *   - One row per accepted report, with no address or identifier.
 *   - The GitHub issue number is recorded after the issue is opened (best-effort, so it may stay
 *     null); the issues opened on a UTC day are counted from these rows, for the daily cap.
 *   - Deleting a report removes its screenshot with it; the issue stays on GitHub.
 */
import type { ReactionDatabase } from "../reactionDatabase/model/databaseTables.js";
import type { LearnerReport } from "../../core/learnerReports/learnerReportCheck.js";

/** A report as Create's Feedback page lists it. */
export interface StoredLearnerReport extends LearnerReport {
  readonly reportId: number;
  readonly githubIssueNumber: number | null;
  readonly receivedAt: Date;
}

export interface LearnerReportPage {
  readonly limit: number;
  /** Only reports with a smaller id (the next page); null for the newest. */
  readonly beforeId: number | null;
}

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** Save `learnerReport`; its new report id. */
export async function saveLearnerReport(
  database: ReactionDatabase,
  learnerReport: LearnerReport,
  receivedAt: Date,
): Promise<number> {
  const { id } = await database
    .insertInto("arrowpush.learnerReports")
    .values({
      reportType: learnerReport.reportType,
      message: learnerReport.message,
      screenshotDataUrl: learnerReport.screenshotDataUrl,
      reactionContext:
        learnerReport.reactionContext === null
          ? null
          : JSON.stringify(learnerReport.reactionContext),
      pageAddress: learnerReport.pageAddress,
      receivedAt,
    })
    .returning("id")
    .executeTakeFirstOrThrow();
  return id;
}

export async function recordIssueNumber(
  database: ReactionDatabase,
  reportId: number,
  githubIssueNumber: number,
): Promise<void> {
  await database
    .updateTable("arrowpush.learnerReports")
    .set({ githubIssueNumber })
    .where("id", "=", reportId)
    .execute();
}

/** How many reports received on the UTC day of `moment` had an issue opened. */
export async function countIssuesOpenedOnUtcDay(
  database: ReactionDatabase,
  moment: Date,
): Promise<number> {
  const dayStart = new Date(
    Math.floor(moment.getTime() / MILLISECONDS_PER_DAY) * MILLISECONDS_PER_DAY,
  );
  const dayEnd = new Date(dayStart.getTime() + MILLISECONDS_PER_DAY);
  const { issueCount } = await database
    .selectFrom("arrowpush.learnerReports")
    .select((builder) => builder.fn.countAll<string>().as("issueCount"))
    .where("githubIssueNumber", "is not", null)
    .where("receivedAt", ">=", dayStart)
    .where("receivedAt", "<", dayEnd)
    .executeTakeFirstOrThrow();
  return Number(issueCount);
}

/** Reports newest first, one page at a time. */
export async function listLearnerReports(
  database: ReactionDatabase,
  page: LearnerReportPage,
): Promise<StoredLearnerReport[]> {
  let query = database
    .selectFrom("arrowpush.learnerReports")
    .selectAll()
    .orderBy("id", "desc")
    .limit(page.limit);
  if (page.beforeId !== null) {
    query = query.where("id", "<", page.beforeId);
  }
  const rows = await query.execute();
  return rows.map((row) => ({
    reportId: row.id,
    reportType: row.reportType,
    message: row.message,
    screenshotDataUrl: row.screenshotDataUrl,
    reactionContext: row.reactionContext,
    pageAddress: row.pageAddress,
    githubIssueNumber: row.githubIssueNumber,
    receivedAt: row.receivedAt,
  }));
}

/** Delete one report; false when there was none with that id. */
export async function deleteLearnerReport(
  database: ReactionDatabase,
  reportId: number,
): Promise<boolean> {
  const result = await database
    .deleteFrom("arrowpush.learnerReports")
    .where("id", "=", reportId)
    .executeTakeFirst();
  return result.numDeletedRows > 0n;
}
