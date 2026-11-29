// @vitest-environment jsdom
/**
 * Component tests for the Review page (SPEC §1 "Review", layout A). What it counts and lists is
 * tested in model/reviewView.test.ts; these check that the page shows it. The example catalogue
 * has no mistake families, so only reaction redos appear.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeEach, expect, test } from "vitest";
import {
  PROGRESS_STORAGE_KEY,
  emptyProgress,
  withRun,
  writeProgress,
} from "../../learnerProgress/learnerProgress.js";
import { runOf, stepOf } from "../../../testSupport/progressExamples.js";
import { exampleLearnCatalogue } from "../../../testSupport/trackEdits.js";
import { browserStorage } from "../io/browserStorage.js";
import ReviewPage from "./ReviewPage.svelte";

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

beforeEach(() => {
  browserStorage.removeItem(PROGRESS_STORAGE_KEY);
});

/** A retry on the SN2 example two days ago (local time): its redo is due today. */
function slippedTwoDaysAgo(): void {
  const twoDaysAgo = new Date(Date.now() - 2 * DAY_IN_MILLISECONDS);
  twoDaysAgo.setHours(12, 0, 0, 0);
  const run = runOf("sn2-hydroxide-bromomethane@1", twoDaysAgo.toISOString(), [
    stepOf("afterRetry"),
  ]);
  writeProgress(browserStorage, withRun(emptyProgress(), run));
}

test("before any mistake the page says what Review is for", () => {
  render(ReviewPage, { props: { catalogue: exampleLearnCatalogue() } });
  expect(screen.getByText(/Nothing to review yet/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Review past mistakes/ })).toBeNull();
});

test("a due reaction redo shows the count, the stack chips and the queue", () => {
  slippedTwoDaysAgo();
  render(ReviewPage, { props: { catalogue: exampleLearnCatalogue() } });
  expect(screen.getByText("1 to review")).toBeTruthy();
  expect(screen.getByRole("button", { name: /Review past mistakes/ })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Everything · 1" }).getAttribute("aria-pressed")).toBe(
    "true",
  );
  expect(screen.getByText("↺ You got this wrong 2 days ago")).toBeTruthy();
});

test("choosing a family shows its type chips", async () => {
  slippedTwoDaysAgo();
  render(ReviewPage, { props: { catalogue: exampleLearnCatalogue() } });
  await fireEvent.click(screen.getByRole("button", { name: "Polar · 1" }));
  expect(screen.getByRole("button", { name: "All polar · 1" })).toBeTruthy();
});
