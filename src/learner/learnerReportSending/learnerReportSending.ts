/**
 * The feedback form's side of a learner report (docs/SPEC.md §5, "Feedback form"): the request
 * body from the form's fields, sending it to the server, the "Attached" line for the reaction
 * context, and how far a screenshot is scaled down before it is sent.
 *
 * Rules
 *   - The body carries only what the form shows (no identifier, no progress, no browser name);
 *     missing parts are left out. The honeypot's value is sent as `website`.
 *   - Sent as text/plain without credentials, as the weekly return ping: no preflight, no cookie.
 *   - The server's answer becomes a send outcome; a network failure or a server asleep is
 *     "failed", never an error thrown.
 */
import { isRecord } from "../../core/jsonValues/jsonValues.js";
import {
  type LearnerReportType,
  PAGE_ADDRESS_MAX_LENGTH,
  type ReactionContext,
  type ReportedRunMode,
} from "../../core/learnerReports/learnerReportCheck.js";

/** The feedback route on the server (backendServer/routes/learnerReportRoutes.ts). */
export const LEARNER_REPORT_PATH = "/api/feedback";

/** The longest side of a screenshot as sent, in pixels. */
export const SCREENSHOT_MAX_LONG_SIDE = 1600;

/** The global fetch, or a fake in tests. */
export type LearnerReportFetch = (url: string, init: RequestInit) => Promise<Response>;

export interface LearnerReportFormParts {
  readonly reportType: LearnerReportType;
  readonly message: string;
  readonly screenshotDataUrl: string | null;
  readonly reactionContext: ReactionContext | null;
  /** location.hash */
  readonly pageAddress: string;
  /** The hidden field's value: "" from a person. */
  readonly honeypotValue: string;
}

export type LearnerReportSendOutcome =
  | { readonly sendOutcome: "sent"; readonly issueAddress: string | null }
  | { readonly sendOutcome: "refused"; readonly refusalReason: string }
  | { readonly sendOutcome: "rateLimited" }
  | { readonly sendOutcome: "failed" };

export type LearnerReportSender = (
  body: Readonly<Record<string, unknown>>,
) => Promise<LearnerReportSendOutcome>;

const MODE_TO_LABEL: Readonly<Record<ReportedRunMode, string>> = {
  practice: "practice",
  daily: "today's puzzle",
  checkpoint: "Learn",
  spacedReview: "Review",
  master: "Master",
};

export function learnerReportBodyOf(parts: LearnerReportFormParts): Record<string, unknown> {
  const { pageAddress } = parts;
  const sendsPageAddress =
    pageAddress.startsWith("#") && pageAddress.length <= PAGE_ADDRESS_MAX_LENGTH;
  return {
    reportType: parts.reportType,
    message: parts.message.trim(),
    ...(parts.screenshotDataUrl === null
      ? {}
      : { screenshot: { dataUrl: parts.screenshotDataUrl } }),
    ...(parts.reactionContext === null ? {} : { reactionContext: parts.reactionContext }),
    ...(sendsPageAddress ? { pageAddress } : {}),
    website: parts.honeypotValue,
  };
}

/** "Nitration of benzene, version 3 · practice · step 2 of 4" */
export function reactionContextLine(reactionContext: ReactionContext, title: string): string {
  const { versionNumber, mode, stepNumber, stepCount } = reactionContext;
  return (
    `${title}, version ${String(versionNumber)} · ${MODE_TO_LABEL[mode]} · ` +
    `step ${String(stepNumber)} of ${String(stepCount)}`
  );
}

/** The size a width × height picture is drawn at so its long side is at most `maxLongSide`. */
export function scaledScreenshotSize(
  width: number,
  height: number,
  maxLongSide: number = SCREENSHOT_MAX_LONG_SIDE,
): { width: number; height: number } {
  const factor = Math.min(1, maxLongSide / Math.max(width, height));
  return { width: Math.round(width * factor), height: Math.round(height * factor) };
}

async function sendOutcomeOf(answer: Response): Promise<LearnerReportSendOutcome> {
  if (answer.status === 429) {
    return { sendOutcome: "rateLimited" };
  }
  const answerBody: unknown = await answer.json().catch(() => null);
  const field = (name: string): unknown => (isRecord(answerBody) ? answerBody[name] : undefined);
  if (answer.status === 201) {
    const issueAddress = field("issueAddress");
    return {
      sendOutcome: "sent",
      issueAddress: typeof issueAddress === "string" ? issueAddress : null,
    };
  }
  const refusalReason = field("error");
  if (answer.status === 400 && typeof refusalReason === "string") {
    return { sendOutcome: "refused", refusalReason };
  }
  return { sendOutcome: "failed" };
}

/** A sender to `serverAddress` ("https://create.arrowpushing.com") at LEARNER_REPORT_PATH. */
export function createLearnerReportSender(
  serverAddress: string,
  fetchFunction: LearnerReportFetch,
): LearnerReportSender {
  const reportAddress = `${serverAddress.replace(/\/+$/, "")}${LEARNER_REPORT_PATH}`;
  return async (body) => {
    try {
      const answer = await fetchFunction(reportAddress, {
        method: "POST",
        headers: { "content-type": "text/plain" },
        body: JSON.stringify(body),
        credentials: "omit",
      });
      return await sendOutcomeOf(answer);
    } catch {
      return { sendOutcome: "failed" };
    }
  };
}
