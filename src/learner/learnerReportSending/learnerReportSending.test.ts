/**
 * Tests for learnerReportSending.ts: the feedback form's request, sending it, the attached line
 * and the screenshot's size (docs/SPEC.md §5, "Feedback form").
 */
import { describe, expect, test } from "vitest";
import type { ReactionContext } from "../../core/learnerReports/learnerReportCheck.js";
import {
  LEARNER_REPORT_PATH,
  type LearnerReportFetch,
  type LearnerReportSender,
  createLearnerReportSender,
  learnerReportBodyOf,
  reactionContextLine,
  scaledScreenshotSize,
} from "./learnerReportSending.js";

const CONTEXT: ReactionContext = {
  reactionSlug: "nitration-of-benzene",
  versionNumber: 3,
  mode: "practice",
  stepNumber: 2,
  stepCount: 4,
};

describe("learnerReportBodyOf", () => {
  test("every part the form has, with the honeypot's value", () => {
    expect(
      learnerReportBodyOf({
        reportType: "reaction",
        message: " Step 2 is wrong ",
        screenshotDataUrl: "data:image/png;base64,AAAA",
        reactionContext: CONTEXT,
        pageAddress: "#/practice?type=sn2",
        honeypotValue: "",
      }),
    ).toEqual({
      reportType: "reaction",
      message: "Step 2 is wrong",
      screenshot: { dataUrl: "data:image/png;base64,AAAA" },
      reactionContext: CONTEXT,
      pageAddress: "#/practice?type=sn2",
      website: "",
    });
  });

  test("leaves out what is missing, and an empty or overlong page address", () => {
    const parts = {
      reportType: "bug",
      message: "x",
      screenshotDataUrl: null,
      reactionContext: null,
      honeypotValue: "",
    } as const;
    expect(learnerReportBodyOf({ ...parts, pageAddress: "" })).toEqual({
      reportType: "bug",
      message: "x",
      website: "",
    });
    expect(
      learnerReportBodyOf({ ...parts, pageAddress: `#/${"a".repeat(300)}` }),
    ).not.toHaveProperty("pageAddress");
  });
});

describe("reactionContextLine", () => {
  test("the reaction's title, its version, the mode and the step", () => {
    expect(reactionContextLine(CONTEXT, "Nitration of benzene")).toBe(
      "Nitration of benzene, version 3 · practice · step 2 of 4",
    );
  });

  test("names each mode the way the site does", () => {
    const modeLine = (mode: ReactionContext["mode"]): string =>
      reactionContextLine({ ...CONTEXT, mode }, "X");
    expect(modeLine("daily")).toContain("· today's puzzle ·");
    expect(modeLine("checkpoint")).toContain("· Learn ·");
    expect(modeLine("spacedReview")).toContain("· Review ·");
    expect(modeLine("master")).toContain("· Master ·");
  });
});

describe("scaledScreenshotSize", () => {
  test("a small picture keeps its size", () => {
    expect(scaledScreenshotSize(800, 600)).toEqual({ width: 800, height: 600 });
  });

  test("the long side comes down to 1,600 px, keeping the shape", () => {
    expect(scaledScreenshotSize(3200, 1800)).toEqual({ width: 1600, height: 900 });
    expect(scaledScreenshotSize(1000, 4000)).toEqual({ width: 400, height: 1600 });
  });

  test("a smaller long side when asked (re-encoding a picture still too large)", () => {
    expect(scaledScreenshotSize(3200, 1800, 800)).toEqual({ width: 800, height: 450 });
  });
});

describe("createLearnerReportSender", () => {
  function sender(
    status: number,
    answer: unknown,
  ): { send: LearnerReportSender; requests: { url: string; init: RequestInit }[] } {
    const requests: { url: string; init: RequestInit }[] = [];
    const fetchFunction: LearnerReportFetch = (url, init) => {
      requests.push({ url, init });
      return Promise.resolve(new Response(JSON.stringify(answer), { status }));
    };
    return { send: createLearnerReportSender("https://create.example/", fetchFunction), requests };
  }

  const BODY = { reportType: "bug", message: "x", website: "" };

  test("posts the body as text/plain, no credentials; sent with the issue's address", async () => {
    const { send, requests } = sender(201, { issueAddress: "https://github.com/o/r/issues/4" });
    expect(await send(BODY)).toEqual({
      sendOutcome: "sent",
      issueAddress: "https://github.com/o/r/issues/4",
    });
    expect(requests[0]?.url).toBe(`https://create.example${LEARNER_REPORT_PATH}`);
    expect(requests[0]?.init).toMatchObject({
      method: "POST",
      headers: { "content-type": "text/plain" },
      credentials: "omit",
      body: JSON.stringify(BODY),
    });
  });

  test("sent with no issue when the server opened none", async () => {
    const { send } = sender(201, { issueAddress: null });
    expect(await send(BODY)).toEqual({ sendOutcome: "sent", issueAddress: null });
  });
});

describe("the sender's outcomes", () => {
  function sender(status: number, answer: unknown): { send: LearnerReportSender } {
    const fetchFunction: LearnerReportFetch = () =>
      Promise.resolve(new Response(JSON.stringify(answer), { status }));
    return { send: createLearnerReportSender("https://create.example/", fetchFunction) };
  }

  const BODY = { reportType: "bug", message: "x", website: "" };

  test("a 400 gives the server's reason; a 429 is rate limited", async () => {
    expect(await sender(400, { error: "message is too long" }).send(BODY)).toEqual({
      sendOutcome: "refused",
      refusalReason: "message is too long",
    });
    expect(await sender(429, { error: "too many" }).send(BODY)).toEqual({
      sendOutcome: "rateLimited",
    });
  });

  test("any other answer, or no answer, failed", async () => {
    expect(await sender(503, "asleep").send(BODY)).toEqual({ sendOutcome: "failed" });
    const offline = createLearnerReportSender("https://create.example", () =>
      Promise.reject(new Error("offline")),
    );
    expect(await offline(BODY)).toEqual({ sendOutcome: "failed" });
  });
});
