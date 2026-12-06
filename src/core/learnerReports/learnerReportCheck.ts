/**
 * A learner report (docs/SPEC.md §5, "Feedback form"; term in docs/schema-design.md §0): one
 * message sent from the learner site's feedback form, and the server's check of the body.
 *
 * Body (JSON)
 *   reportType       "reaction" | "bug" | "suggestion" | "other"   (required)
 *   message          1 to LEARNER_REPORT_MESSAGE_MAX_LENGTH characters after trimming (required)
 *   screenshot       {dataUrl}: a PNG or JPEG data URL of at most SCREENSHOT_MAX_BYTES decoded
 *   reactionContext  {reactionSlug, versionNumber, mode, stepNumber, stepCount}: the reaction the
 *                    report was sent from
 *   pageAddress      the learner site's hash route ("#/..."), at most PAGE_ADDRESS_MAX_LENGTH
 *   website          the honeypot: hidden from people, so a non-empty value means a bot
 * Any other field is refused: the form sends nothing else (no contact, no identifier).
 */
import { isRecord } from "../jsonValues/jsonValues.js";

export const LEARNER_REPORT_TYPES = ["reaction", "bug", "suggestion", "other"] as const;
export type LearnerReportType = (typeof LEARNER_REPORT_TYPES)[number];

/** The run modes a report can come from (progress.schema.json, runs' mode). */
export const REPORTED_RUN_MODES = [
  "practice",
  "daily",
  "checkpoint",
  "spacedReview",
  "master",
] as const;
export type ReportedRunMode = (typeof REPORTED_RUN_MODES)[number];

export const LEARNER_REPORT_MESSAGE_MAX_LENGTH = 5000;

/** 600 KB decoded: a report stays under the server's 1 MiB request body limit. */
export const SCREENSHOT_MAX_BYTES = 600 * 1024;

export const PAGE_ADDRESS_MAX_LENGTH = 200;

const REPORT_FIELD_NAMES = [
  "reportType",
  "message",
  "screenshot",
  "reactionContext",
  "pageAddress",
  "website",
];

const SCREENSHOT_DATA_URL = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]*={0,2})$/;
const REACTION_SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
/** A hash route of URL-safe characters only: it is quoted in the public issue. */
const PAGE_ADDRESS = /^#[A-Za-z0-9/?=&@._~%+-]*$/;

export interface ReactionContext {
  readonly reactionSlug: string;
  readonly versionNumber: number;
  readonly mode: ReportedRunMode;
  /** The step being played, counted from 1. */
  readonly stepNumber: number;
  readonly stepCount: number;
}

export interface LearnerReport {
  readonly reportType: LearnerReportType;
  /** Trimmed. */
  readonly message: string;
  readonly screenshotDataUrl: string | null;
  readonly reactionContext: ReactionContext | null;
  readonly pageAddress: string | null;
}

export type LearnerReportCheckOutcome =
  | { readonly reportVerdict: "accepted"; readonly learnerReport: LearnerReport }
  | { readonly reportVerdict: "honeypot" }
  | { readonly reportVerdict: "refused"; readonly refusalReason: string };

/** A part of the body read, or the reason it was refused. */
type PartReading<Part> = { readonly part: Part } | { readonly refusalReason: string };

/** How many bytes a base64 text decodes to. */
export function decodedByteCountOfBase64(base64: string): number {
  const paddingLength = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return (base64.length / 4) * 3 - paddingLength;
}

function isPositiveWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

function reportTypeOf(value: unknown): PartReading<LearnerReportType> {
  if ((LEARNER_REPORT_TYPES as readonly unknown[]).includes(value)) {
    return { part: value as LearnerReportType };
  }
  return { refusalReason: `reportType must be one of: ${LEARNER_REPORT_TYPES.join(", ")}` };
}

function messageOf(value: unknown): PartReading<string> {
  const message = typeof value === "string" ? value.trim() : "";
  if (message === "") {
    return { refusalReason: "message is required" };
  }
  if (message.length > LEARNER_REPORT_MESSAGE_MAX_LENGTH) {
    const maximum = String(LEARNER_REPORT_MESSAGE_MAX_LENGTH);
    return { refusalReason: `message is too long (${maximum} characters at most)` };
  }
  return { part: message };
}

function screenshotOf(value: unknown): PartReading<string | null> {
  if (value === undefined || value === null) {
    return { part: null };
  }
  const dataUrl = isRecord(value) ? value["dataUrl"] : undefined;
  const match = typeof dataUrl === "string" ? SCREENSHOT_DATA_URL.exec(dataUrl) : null;
  const base64 = match?.[2];
  if (base64 === undefined || base64.length % 4 !== 0) {
    return { refusalReason: "screenshot must be {dataUrl} with a PNG or JPEG base64 data URL" };
  }
  if (decodedByteCountOfBase64(base64) > SCREENSHOT_MAX_BYTES) {
    const maximum = String(SCREENSHOT_MAX_BYTES / 1024);
    return { refusalReason: `screenshot is too large (${maximum} KB at most)` };
  }
  return { part: dataUrl as string };
}

function isReactionContext(value: unknown): value is ReactionContext {
  if (!isRecord(value)) {
    return false;
  }
  const { reactionSlug, versionNumber, mode, stepNumber, stepCount } = value;
  return (
    typeof reactionSlug === "string" &&
    REACTION_SLUG.test(reactionSlug) &&
    isPositiveWholeNumber(versionNumber) &&
    (REPORTED_RUN_MODES as readonly unknown[]).includes(mode) &&
    isPositiveWholeNumber(stepNumber) &&
    isPositiveWholeNumber(stepCount) &&
    stepNumber <= stepCount &&
    Object.keys(value).length === 5
  );
}

function reactionContextOf(value: unknown): PartReading<ReactionContext | null> {
  if (value === undefined || value === null) {
    return { part: null };
  }
  if (!isReactionContext(value)) {
    return {
      refusalReason:
        "reactionContext must be {reactionSlug, versionNumber, mode, stepNumber, stepCount}",
    };
  }
  const { reactionSlug, versionNumber, mode, stepNumber, stepCount } = value;
  return { part: { reactionSlug, versionNumber, mode, stepNumber, stepCount } };
}

function pageAddressOf(value: unknown): PartReading<string | null> {
  if (value === undefined || value === null) {
    return { part: null };
  }
  if (
    typeof value !== "string" ||
    !PAGE_ADDRESS.test(value) ||
    value.length > PAGE_ADDRESS_MAX_LENGTH
  ) {
    const maximum = String(PAGE_ADDRESS_MAX_LENGTH);
    return { refusalReason: `pageAddress must be a hash route of at most ${maximum} characters` };
  }
  return { part: value };
}

function isHoneypotFilled(value: unknown): boolean {
  return value !== undefined && value !== null && value !== "";
}

/** The first refusal among the readings, if any. */
function firstRefusal(readings: readonly PartReading<unknown>[]): string | null {
  for (const reading of readings) {
    if ("refusalReason" in reading) {
      return reading.refusalReason;
    }
  }
  return null;
}

function partOf<Part>(reading: PartReading<Part>): Part {
  return (reading as { readonly part: Part }).part;
}

/** The server's check of one feedback form body. */
export function checkLearnerReport(body: unknown): LearnerReportCheckOutcome {
  if (!isRecord(body)) {
    return { reportVerdict: "refused", refusalReason: "the body is not a JSON object" };
  }
  const extraFieldNames = Object.keys(body).filter((name) => !REPORT_FIELD_NAMES.includes(name));
  if (extraFieldNames.length > 0) {
    const refusalReason = `unexpected field: ${extraFieldNames.join(", ")}`;
    return { reportVerdict: "refused", refusalReason };
  }
  if (isHoneypotFilled(body["website"])) {
    return { reportVerdict: "honeypot" };
  }
  const reportType = reportTypeOf(body["reportType"]);
  const message = messageOf(body["message"]);
  const screenshot = screenshotOf(body["screenshot"]);
  const reactionContext = reactionContextOf(body["reactionContext"]);
  const pageAddress = pageAddressOf(body["pageAddress"]);
  const refusalReason = firstRefusal([
    reportType,
    message,
    screenshot,
    reactionContext,
    pageAddress,
  ]);
  if (refusalReason !== null) {
    return { reportVerdict: "refused", refusalReason };
  }
  return {
    reportVerdict: "accepted",
    learnerReport: {
      reportType: partOf(reportType),
      message: partOf(message),
      screenshotDataUrl: partOf(screenshot),
      reactionContext: partOf(reactionContext),
      pageAddress: partOf(pageAddress),
    },
  };
}
