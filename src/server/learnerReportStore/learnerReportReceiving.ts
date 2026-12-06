/**
 * Receiving one learner report from the feedback form (docs/SPEC.md §5, "Feedback form").
 *
 * Steps
 *   1. Rate limit by client address (LEARNER_REPORTS_PER_ADDRESS_PER_HOUR, in memory only):
 *      over it → "rateLimited".
 *   2. checkLearnerReport: refused → "refused" with the reason; a filled honeypot → answered
 *      "sent" with nothing kept, so a bot learns nothing.
 *   3. Save the report.
 *   4. Best-effort, when issue settings are given and fewer than ISSUES_PER_UTC_DAY issues were
 *      opened today: open the GitHub issue and record its number. A failure leaves the report
 *      saved without one.
 */
import type { ReactionDatabase } from "../reactionDatabase/model/databaseTables.js";
import { checkLearnerReport } from "../../core/learnerReports/learnerReportCheck.js";
import { learnerReportIssueOf } from "../../core/learnerReports/learnerReportIssue.js";
import type { AddressRateLimiter } from "../weeklyReturnCounters/addressRateLimit.js";
import {
  type IssueFetchFunction,
  type IssueSettings,
  openGithubIssue,
} from "./githubIssueOpening.js";
import type { LearnerReport } from "../../core/learnerReports/learnerReportCheck.js";
import {
  countIssuesOpenedOnUtcDay,
  recordIssueNumber,
  saveLearnerReport,
} from "./learnerReportRows.js";

/** 5 reports per address per hour: plenty for one person, little for a flood. */
export const LEARNER_REPORTS_PER_ADDRESS_PER_HOUR = 5;

/** At most 20 issues a UTC day; reports past that are only saved. */
export const ISSUES_PER_UTC_DAY = 20;

export interface IssueOpening {
  readonly issueSettings: IssueSettings;
  readonly fetchFunction: IssueFetchFunction;
}

export interface LearnerReportReceiver {
  readonly database: ReactionDatabase;
  readonly rateLimiter: AddressRateLimiter;
  /** null: FEEDBACK_ISSUE_REPOSITORY and FEEDBACK_ISSUE_TOKEN are not set. */
  readonly issueOpening: IssueOpening | null;
  /** For the issue's link to the reaction; null when not set. */
  readonly learnerSiteAddress: string | null;
}

export interface LearnerReportRequest {
  /** The client's address (CF-Connecting-IP), only for the rate limit. */
  readonly clientAddress: string;
  /** The parsed body; undefined when it was not JSON. */
  readonly body: unknown;
  readonly receivedAt: Date;
}

export type LearnerReportReceipt =
  | { readonly receiptKind: "sent"; readonly issueNumber: number | null }
  | { readonly receiptKind: "refused"; readonly refusalReason: string }
  | { readonly receiptKind: "rateLimited" };

async function openIssueUnderCap(
  receiver: LearnerReportReceiver,
  learnerReport: LearnerReport,
  reportId: number,
  receivedAt: Date,
): Promise<number | null> {
  const { database, issueOpening, learnerSiteAddress } = receiver;
  if (issueOpening === null) {
    return null;
  }
  if ((await countIssuesOpenedOnUtcDay(database, receivedAt)) >= ISSUES_PER_UTC_DAY) {
    return null;
  }
  const issue = learnerReportIssueOf(learnerReport, reportId, learnerSiteAddress);
  const issueNumber = await openGithubIssue(
    issueOpening.issueSettings,
    issueOpening.fetchFunction,
    issue,
  );
  if (issueNumber !== null) {
    await recordIssueNumber(database, reportId, issueNumber);
  }
  return issueNumber;
}

export async function receiveLearnerReport(
  receiver: LearnerReportReceiver,
  request: LearnerReportRequest,
): Promise<LearnerReportReceipt> {
  const { clientAddress, body, receivedAt } = request;
  if (receiver.rateLimiter.decide(clientAddress, receivedAt) !== "admitted") {
    return { receiptKind: "rateLimited" };
  }
  const reportCheck = checkLearnerReport(body);
  if (reportCheck.reportVerdict === "refused") {
    return { receiptKind: "refused", refusalReason: reportCheck.refusalReason };
  }
  if (reportCheck.reportVerdict === "honeypot") {
    return { receiptKind: "sent", issueNumber: null };
  }
  const { learnerReport } = reportCheck;
  const reportId = await saveLearnerReport(receiver.database, learnerReport, receivedAt);
  const issueNumber = await openIssueUnderCap(receiver, learnerReport, reportId, receivedAt);
  return { receiptKind: "sent", issueNumber };
}
