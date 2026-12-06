/**
 * The GitHub issue opened for a learner report (docs/SPEC.md §5, "Feedback form"). The repository
 * is public and the report anonymous, so the message goes inside a code fence: no mention
 * notifies anyone, and no link, image or issue reference renders. The screenshot never goes into
 * the issue (it stays on Create's Feedback page).
 */
import type { LearnerReport, LearnerReportType } from "./learnerReportCheck.js";

export interface LearnerReportIssue {
  readonly title: string;
  readonly body: string;
  readonly labels: readonly string[];
}

export const LEARNER_REPORT_TYPE_TO_LABEL: Readonly<Record<LearnerReportType, string>> = {
  reaction: "Problem with a reaction",
  bug: "Bug in the site",
  suggestion: "Suggestion",
  other: "Other",
};

const TITLE_MESSAGE_MAX_LENGTH = 80;

/** A code fence around `text`, one backtick longer than its longest run of backticks. */
export function codeFenceAround(text: string): string {
  const longestRun = Math.max(0, ...(text.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(Math.max(3, longestRun + 1));
  return `${fence}text\n${text}\n${fence}`;
}

function titleOf(learnerReport: LearnerReport): string {
  const firstLine =
    learnerReport.message
      .split("\n")
      .map((line) => line.trim())
      .find((line) => line !== "") ?? "";
  const shortened =
    firstLine.length > TITLE_MESSAGE_MAX_LENGTH
      ? `${firstLine.slice(0, TITLE_MESSAGE_MAX_LENGTH - 1)}…`
      : firstLine;
  return `[${learnerReport.reportType}] ${shortened}`;
}

function reactionLines(learnerReport: LearnerReport, learnerSiteAddress: string | null): string[] {
  const { reactionContext } = learnerReport;
  if (reactionContext === null) {
    return [];
  }
  const { reactionSlug, versionNumber, mode, stepNumber, stepCount } = reactionContext;
  const name = `${reactionSlug}, version ${String(versionNumber)}`;
  const reaction =
    learnerSiteAddress === null
      ? name
      : `[${name}](${learnerSiteAddress.replace(/\/+$/, "")}/#/play/${reactionSlug}@${String(versionNumber)})`;
  return [
    `**Reaction:** ${reaction}`,
    `**Where:** ${mode}, step ${String(stepNumber)} of ${String(stepCount)}`,
  ];
}

/** The issue for report `reportId`; links to the learner site when its address is known. */
export function learnerReportIssueOf(
  learnerReport: LearnerReport,
  reportId: number,
  learnerSiteAddress: string | null,
): LearnerReportIssue {
  const detailLines = [
    `**Type:** ${LEARNER_REPORT_TYPE_TO_LABEL[learnerReport.reportType]}`,
    ...reactionLines(learnerReport, learnerSiteAddress),
    ...(learnerReport.pageAddress === null ? [] : [`**Page:** \`${learnerReport.pageAddress}\``]),
    ...(learnerReport.screenshotDataUrl === null
      ? []
      : [`**Screenshot:** on Create's Feedback page (report ${String(reportId)})`]),
  ];
  const body = [
    detailLines.join("\n"),
    codeFenceAround(learnerReport.message),
    "---\n_Sent from the site's feedback form._",
  ].join("\n\n");
  return {
    title: titleOf(learnerReport),
    body: `${body}\n`,
    labels: ["feedback", "needs-triage", learnerReport.reportType],
  };
}
