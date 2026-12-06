// @vitest-environment jsdom
/**
 * Component tests for LearnerReportsPage.svelte: the owner's Feedback page (docs/SPEC.md §5,
 * "Feedback form") lists learner reports and deletes them.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { tick } from "svelte";
import { expect, test, vi } from "vitest";
import type { ListedLearnerReport } from "../model/contributorClientInterface.js";
import LearnerReportsPage from "./LearnerReportsPage.svelte";

const REACTION_REPORT: ListedLearnerReport = {
  reportId: 41,
  reportType: "reaction",
  message: "Step 2 is wrong",
  screenshotDataUrl: "data:image/jpeg;base64,AAAA",
  reactionContext: {
    reactionSlug: "nitration-of-benzene",
    versionNumber: 3,
    mode: "practice",
    stepNumber: 2,
    stepCount: 4,
  },
  pageAddress: "#/practice",
  githubIssueNumber: 9,
  issueAddress: "https://github.com/o/r/issues/9",
  receivedAt: "2026-12-06T10:00:00Z",
};

async function settle(): Promise<void> {
  await tick();
  await Promise.resolve();
  await tick();
}

test("lists each report with its type, message, reaction, screenshot and issue link", async () => {
  render(LearnerReportsPage, {
    props: {
      client: {
        learnerReports: () => Promise.resolve([REACTION_REPORT]),
        deleteLearnerReport: () => Promise.resolve({ outcome: "done" }),
      },
    },
  });
  await settle();
  expect(screen.getByText("Problem with a reaction")).toBeTruthy();
  expect(screen.getByText("Step 2 is wrong")).toBeTruthy();
  expect(screen.getByText(/nitration-of-benzene, version 3 · practice · step 2 of 4/)).toBeTruthy();
  expect(screen.getByRole("img", { name: "Screenshot of report 41" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "issue #9" }).getAttribute("href")).toBe(
    "https://github.com/o/r/issues/9",
  );
});

test("Delete, once confirmed, removes the report", async () => {
  const deleteLearnerReport = vi.fn(() => Promise.resolve({ outcome: "done" as const }));
  vi.spyOn(window, "confirm").mockReturnValue(true);
  render(LearnerReportsPage, {
    props: {
      client: { learnerReports: () => Promise.resolve([REACTION_REPORT]), deleteLearnerReport },
    },
  });
  await settle();
  await fireEvent.click(screen.getByRole("button", { name: "Delete" }));
  await settle();
  expect(deleteLearnerReport).toHaveBeenCalledWith(41);
  expect(screen.getByText("No reports yet.")).toBeTruthy();
});

test("a refused load shows the server's reason", async () => {
  render(LearnerReportsPage, {
    props: {
      client: {
        learnerReports: () => Promise.reject(new Error("403 forbidden")),
        deleteLearnerReport: () => Promise.resolve({ outcome: "done" }),
      },
    },
  });
  await settle();
  expect(screen.getByRole("alert").textContent).toContain("403 forbidden");
});
