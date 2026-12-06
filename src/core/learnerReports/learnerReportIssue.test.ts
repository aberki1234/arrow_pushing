/**
 * Tests for learnerReportIssue.ts: the GitHub issue opened for a learner report on the public
 * repository (docs/SPEC.md §5, "Feedback form").
 */
import { describe, expect, test } from "vitest";
import type { LearnerReport } from "./learnerReportCheck.js";
import { codeFenceAround, learnerReportIssueOf } from "./learnerReportIssue.js";

const LEARNER_SITE = "https://arrowpushing.com";

const reactionReport: LearnerReport = {
  reportType: "reaction",
  message: "Step 2 is wrong\n\nthe arrow should start from the lone pair on N.",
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
  message: "   \n  The theme button does nothing",
  screenshotDataUrl: null,
  reactionContext: null,
  pageAddress: null,
};

describe("the title", () => {
  test("the type in brackets, then the message's first line", () => {
    expect(learnerReportIssueOf(reactionReport, 41, LEARNER_SITE).title).toBe(
      "[reaction] Step 2 is wrong",
    );
  });

  test("the first non-blank line, trimmed", () => {
    expect(learnerReportIssueOf(bareReport, 7, null).title).toBe(
      "[bug] The theme button does nothing",
    );
  });

  test("a long first line is cut to 80 characters with an ellipsis", () => {
    const report = { ...bareReport, message: "x".repeat(120) };
    expect(learnerReportIssueOf(report, 7, null).title).toBe(`[bug] ${"x".repeat(79)}…`);
  });
});

describe("the labels", () => {
  test("feedback, needs-triage and the type", () => {
    expect(learnerReportIssueOf(reactionReport, 41, LEARNER_SITE).labels).toEqual([
      "feedback",
      "needs-triage",
      "reaction",
    ]);
  });
});

describe("the body", () => {
  const body = learnerReportIssueOf(reactionReport, 41, LEARNER_SITE).body;

  test("names the type, the reaction with a link, the mode, the step and the page", () => {
    expect(body).toContain("**Type:** Problem with a reaction");
    expect(body).toContain(
      "**Reaction:** [nitration-of-benzene, version 3](https://arrowpushing.com/#/play/nitration-of-benzene@3)",
    );
    expect(body).toContain("**Where:** practice, step 2 of 4");
    expect(body).toContain("**Page:** `#/practice`");
  });

  test("points to the screenshot on Create's Feedback page, never embeds it", () => {
    expect(body).toContain("**Screenshot:** on Create's Feedback page (report 41)");
    expect(body).not.toContain("data:image");
  });

  test("puts the message in a code fence and ends with where it came from", () => {
    expect(body).toContain("```text\nStep 2 is wrong\n\nthe arrow");
    expect(body.trimEnd().endsWith("_Sent from the site's feedback form._")).toBe(true);
  });

  test("a report with no reaction, page or screenshot leaves those lines out", () => {
    const bareBody = learnerReportIssueOf(bareReport, 7, LEARNER_SITE).body;
    expect(bareBody).toContain("**Type:** Bug in the site");
    expect(bareBody).not.toContain("**Reaction:**");
    expect(bareBody).not.toContain("**Page:**");
    expect(bareBody).not.toContain("**Screenshot:**");
  });

  test("without the learner site's address the reaction is named without a link", () => {
    const unlinkedBody = learnerReportIssueOf(reactionReport, 41, null).body;
    expect(unlinkedBody).toContain("**Reaction:** nitration-of-benzene, version 3\n");
  });

  test("a mention or a link in the message stays inside the fence", () => {
    const report = { ...bareReport, message: "@someone look ![x](https://t.example/p.png)" };
    const fencedBody = learnerReportIssueOf(report, 7, null).body;
    expect(fencedBody).toContain("```text\n@someone look ![x](https://t.example/p.png)\n```");
  });
});

describe("codeFenceAround", () => {
  test("three backticks when the text has none", () => {
    expect(codeFenceAround("plain")).toBe("```text\nplain\n```");
  });

  test("one backtick longer than the longest run in the text, so it cannot close early", () => {
    expect(codeFenceAround("a ``` b ```` c")).toBe("`````text\na ``` b ```` c\n`````");
  });
});
