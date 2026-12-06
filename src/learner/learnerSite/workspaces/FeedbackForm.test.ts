// @vitest-environment jsdom
/**
 * Component tests for FeedbackForm.svelte (docs/SPEC.md §5, "Feedback form"): it opens on
 * openFeedbackForm(), sends what the learner typed with the reaction attached, and says how it
 * went.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, test } from "vitest";
import type {
  LearnerReportSendOutcome,
  LearnerReportSender,
} from "../../learnerReportSending/learnerReportSending.js";
import { openFeedbackForm } from "../io/feedbackFormOpening.js";
import FeedbackForm from "./FeedbackForm.svelte";

const CONTEXT = {
  reactionSlug: "nitration-of-benzene",
  versionNumber: 3,
  mode: "practice",
  stepNumber: 2,
  stepCount: 4,
} as const;

function renderedForm(outcome: LearnerReportSendOutcome): Readonly<Record<string, unknown>>[] {
  const sentBodies: Readonly<Record<string, unknown>>[] = [];
  const send: LearnerReportSender = (body) => {
    sentBodies.push(body);
    return Promise.resolve(outcome);
  };
  render(FeedbackForm, { props: { send } });
  return sentBodies;
}

async function openFromReaction(): Promise<void> {
  openFeedbackForm({
    reportType: "reaction",
    reactionContext: CONTEXT,
    reactionTitle: "Nitration of benzene",
  });
  await tick();
}

async function typeAndSend(message: string): Promise<void> {
  await fireEvent.input(screen.getByRole("textbox", { name: /message/i }), {
    target: { value: message },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Send" }));
}

test("stays closed until asked to open", () => {
  renderedForm({ sendOutcome: "sent", issueAddress: null });
  expect(screen.queryByRole("dialog")).toBeNull();
});

test("opened from a reaction: the type set, the reaction attached, the public notice", async () => {
  renderedForm({ sendOutcome: "sent", issueAddress: null });
  await openFromReaction();
  expect(screen.getByRole("dialog", { name: "Send feedback" })).toBeTruthy();
  expect(screen.getByRole<HTMLSelectElement>("combobox", { name: /type/i }).value).toBe("reaction");
  expect(screen.getByText(/Nitration of benzene, version 3 · practice · step 2 of 4/)).toBeTruthy();
  expect(screen.getByText(/posted publicly as a GitHub issue/)).toBeTruthy();
});

test("sends the message with the reaction and says where to follow it", async () => {
  const sentBodies = renderedForm({
    sendOutcome: "sent",
    issueAddress: "https://github.com/o/r/issues/9",
  });
  await openFromReaction();
  await typeAndSend("Step 2 is wrong");
  await tick();
  expect(sentBodies).toEqual([
    {
      reportType: "reaction",
      message: "Step 2 is wrong",
      reactionContext: CONTEXT,
      website: "",
    },
  ]);
  expect(screen.getByText("Thanks, sent.")).toBeTruthy();
  expect(screen.getByRole("link", { name: "https://github.com/o/r/issues/9" })).toBeTruthy();
});

test("Remove takes the reaction off the report", async () => {
  const sentBodies = renderedForm({ sendOutcome: "sent", issueAddress: null });
  await openFromReaction();
  await fireEvent.click(screen.getByRole("button", { name: "Remove" }));
  await typeAndSend("General comment");
  expect(sentBodies[0]).not.toHaveProperty("reactionContext");
});

test("a refusal shows the server's reason and keeps the message", async () => {
  renderedForm({ sendOutcome: "refused", refusalReason: "message is too long" });
  await openFromReaction();
  await typeAndSend("x");
  await tick();
  expect(screen.getByRole("alert").textContent).toContain("Not sent: message is too long.");
  expect(screen.getByRole<HTMLTextAreaElement>("textbox", { name: /message/i }).value).toBe("x");
});

test("Send is disabled until there is a message", async () => {
  renderedForm({ sendOutcome: "sent", issueAddress: null });
  await openFromReaction();
  expect(screen.getByRole<HTMLButtonElement>("button", { name: "Send" }).disabled).toBe(true);
});
