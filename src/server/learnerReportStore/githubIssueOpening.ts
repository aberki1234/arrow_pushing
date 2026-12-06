/**
 * Opening a learner report's GitHub issue (docs/SPEC.md §5, "Feedback form") through GitHub's REST
 * API, with a fine-grained token allowed Issues read and write on that repository only. Best-effort:
 * the report is already saved, so a failure gives null and never throws.
 */
import type { LearnerReportIssue } from "../../core/learnerReports/learnerReportIssue.js";
import { isRecord } from "../../core/jsonValues/jsonValues.js";

/** Where issues go: FEEDBACK_ISSUE_REPOSITORY and FEEDBACK_ISSUE_TOKEN. */
export interface IssueSettings {
  /** owner/name */
  readonly repository: string;
  readonly token: string;
}

/** The global fetch, or a fake in tests. */
export type IssueFetchFunction = (url: string, init?: RequestInit) => Promise<Response>;

const GITHUB_API_ADDRESS = "https://api.github.com";
const ISSUE_REQUEST_TIMEOUT_MILLISECONDS = 10_000;

/** The new issue's number, or null when GitHub did not open it. */
export async function openGithubIssue(
  issueSettings: IssueSettings,
  fetchFunction: IssueFetchFunction,
  issue: LearnerReportIssue,
): Promise<number | null> {
  try {
    const response = await fetchFunction(
      `${GITHUB_API_ADDRESS}/repos/${issueSettings.repository}/issues`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${issueSettings.token}`,
          accept: "application/vnd.github+json",
          "content-type": "application/json",
          "x-github-api-version": "2022-11-28",
        },
        body: JSON.stringify({ title: issue.title, body: issue.body, labels: issue.labels }),
        signal: AbortSignal.timeout(ISSUE_REQUEST_TIMEOUT_MILLISECONDS),
      },
    );
    if (response.status !== 201) {
      return null;
    }
    const answer: unknown = await response.json();
    const issueNumber = isRecord(answer) ? answer["number"] : undefined;
    return typeof issueNumber === "number" ? issueNumber : null;
  } catch {
    return null;
  }
}
