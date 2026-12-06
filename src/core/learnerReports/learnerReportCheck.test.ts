/**
 * Tests for learnerReportCheck.ts: the server's check of a learner report sent from the feedback
 * form (docs/SPEC.md §5, "Feedback form").
 */
import { describe, expect, test } from "vitest";
import {
  LEARNER_REPORT_MESSAGE_MAX_LENGTH,
  SCREENSHOT_MAX_BYTES,
  checkLearnerReport,
  decodedByteCountOfBase64,
} from "./learnerReportCheck.js";

const ONE_PIXEL_PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4" +
  "2mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

const reactionReport = {
  reportType: "reaction",
  message: "  Step 2: the arrow should start from the lone pair on N.  ",
  screenshot: { dataUrl: ONE_PIXEL_PNG },
  reactionContext: {
    reactionSlug: "nitration-of-benzene",
    versionNumber: 3,
    mode: "practice",
    stepNumber: 2,
    stepCount: 4,
  },
  pageAddress: "#/practice/nitration-of-benzene",
  website: "",
};

function refusalOf(body: unknown): string {
  const outcome = checkLearnerReport(body);
  return outcome.reportVerdict === "refused" ? outcome.refusalReason : outcome.reportVerdict;
}

describe("accepted reports", () => {
  test("a full report: the message is trimmed, every part kept", () => {
    expect(checkLearnerReport(reactionReport)).toEqual({
      reportVerdict: "accepted",
      learnerReport: {
        reportType: "reaction",
        message: "Step 2: the arrow should start from the lone pair on N.",
        screenshotDataUrl: ONE_PIXEL_PNG,
        reactionContext: reactionReport.reactionContext,
        pageAddress: "#/practice/nitration-of-benzene",
      },
    });
  });

  test("the bare minimum: a type and a message; the rest is null", () => {
    expect(checkLearnerReport({ reportType: "suggestion", message: "More SN1 please" })).toEqual({
      reportVerdict: "accepted",
      learnerReport: {
        reportType: "suggestion",
        message: "More SN1 please",
        screenshotDataUrl: null,
        reactionContext: null,
        pageAddress: null,
      },
    });
  });

  test("a message of exactly the longest length", () => {
    const message = "a".repeat(LEARNER_REPORT_MESSAGE_MAX_LENGTH);
    expect(refusalOf({ reportType: "bug", message })).toBe("accepted");
  });

  test("a JPEG screenshot", () => {
    const screenshot = { dataUrl: "data:image/jpeg;base64,/9j/4AAQSkZJRg==" };
    expect(refusalOf({ reportType: "bug", message: "x", screenshot })).toBe("accepted");
  });
});

describe("the honeypot", () => {
  test("a filled-in website field is told apart, so the server can answer as if sent", () => {
    expect(checkLearnerReport({ ...reactionReport, website: "http://spam.example" })).toEqual({
      reportVerdict: "honeypot",
    });
  });
});

describe("refused reports", () => {
  test.each([
    ["not an object", "hello", "the body is not a JSON object"],
    ["an unknown type", { reportType: "praise", message: "x" }, "reportType must be one of"],
    ["no message", { reportType: "bug" }, "message is required"],
    ["a blank message", { reportType: "bug", message: "   \n " }, "message is required"],
    ["an extra field", { reportType: "bug", message: "x", email: "a@b.c" }, "unexpected field"],
  ])("%s", (caseName, body, reasonStart) => {
    expect(refusalOf(body)).toContain(reasonStart);
  });

  test("a message one character too long", () => {
    const message = "a".repeat(LEARNER_REPORT_MESSAGE_MAX_LENGTH + 1);
    expect(refusalOf({ reportType: "bug", message })).toContain("message is too long");
  });

  test.each([
    ["a GIF", { dataUrl: "data:image/gif;base64,R0lGODlh" }],
    ["not a data URL", { dataUrl: "https://example.com/a.png" }],
    ["broken base64", { dataUrl: "data:image/png;base64,abc$def" }],
    ["not an object", ONE_PIXEL_PNG],
  ])("a screenshot that is %s", (caseName, screenshot) => {
    expect(refusalOf({ reportType: "bug", message: "x", screenshot })).toContain("screenshot");
  });
});

describe("refused screenshots, reaction contexts and page addresses", () => {
  test("a screenshot over the size limit", () => {
    const base64Length = Math.ceil(((SCREENSHOT_MAX_BYTES + 3) * 4) / 3 / 4) * 4;
    const dataUrl = `data:image/png;base64,${"A".repeat(base64Length)}`;
    expect(refusalOf({ reportType: "bug", message: "x", screenshot: { dataUrl } })).toContain(
      "screenshot is too large",
    );
  });

  test.each([
    ["a bad slug", { reactionSlug: "Bad Slug" }],
    ["a version of 0", { versionNumber: 0 }],
    ["an unknown mode", { mode: "speedrun" }],
    ["a step past the last", { stepNumber: 5 }],
    ["a fractional step count", { stepCount: 2.5 }],
  ])("a reaction context with %s", (caseName, change) => {
    const reactionContext = { ...reactionReport.reactionContext, ...change };
    expect(refusalOf({ reportType: "reaction", message: "x", reactionContext })).toContain(
      "reactionContext",
    );
  });

  test("a page address that is not a hash route", () => {
    expect(refusalOf({ reportType: "bug", message: "x", pageAddress: "https://evil" })).toContain(
      "pageAddress",
    );
  });

  test("a page address with a backtick (it is quoted in the public issue)", () => {
    const pageAddress = "#/practice`@someone`";
    expect(refusalOf({ reportType: "bug", message: "x", pageAddress })).toContain("pageAddress");
  });

  test("a page address over 200 characters", () => {
    const pageAddress = `#/${"a".repeat(199)}`;
    expect(refusalOf({ reportType: "bug", message: "x", pageAddress })).toContain("pageAddress");
  });
});

describe("decodedByteCountOfBase64", () => {
  test.each([
    ["", 0],
    ["QQ==", 1],
    ["QUI=", 2],
    ["QUJD", 3],
    ["QUJDRA==", 4],
  ])("%s decodes to %i bytes", (base64, byteCount) => {
    expect(decodedByteCountOfBase64(base64)).toBe(byteCount);
  });
});
