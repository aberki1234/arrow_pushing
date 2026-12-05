// @vitest-environment jsdom
/**
 * Component tests for the finished view (item 11): a daily result is the tiles and its points in
 * ordinary text, with no share text and no Copy button.
 */
import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { createRawSnippet } from "svelte";
import { expect, test, vi } from "vitest";
import { exampleSessionReaction } from "../../../testSupport/exampleSessions.js";
import { stepOf } from "../../../testSupport/progressExamples.js";
import RunSummary from "./RunSummary.svelte";

const NO_ACTIONS = createRawSnippet(() => ({ render: (): string => "<span></span>" }));

function renderDailySummary(): HTMLElement {
  const { container } = render(RunSummary, {
    props: {
      reaction: exampleSessionReaction("aldol-addition-base"),
      stepResults: [stepOf("afterRetry"), stepOf("firstTry")],
      daily: { puzzleNumber: 2, streak: 3 },
      extras: null,
      actions: NO_ACTIONS,
    },
  });
  return container;
}

test("a daily result is its tiles and its points in ordinary text", () => {
  const container = renderDailySummary();
  const tiles = within(screen.getByRole("list", { name: "Steps" })).getAllByRole("listitem");
  expect(tiles.map((tile) => tile.textContent.trim())).toEqual(["~", "✓"]);
  const points = screen.getByText(/5 \/ 6 points/);
  expect(points.closest("b, strong")).toBeNull();
  expect(container.textContent).toContain("3-day streak");
});

test("there is no share text and no Copy button", () => {
  const container = renderDailySummary();
  expect(container.textContent).not.toContain("ArrowPush");
  expect(screen.queryByRole("button", { name: /Copy/ })).toBeNull();
});

test("the finished view's Share copies the reaction's link; a daily's, the daily", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  const reaction = exampleSessionReaction("aldol-addition-base");
  const practice = render(RunSummary, {
    props: {
      reaction,
      stepResults: [stepOf("firstTry")],
      daily: null,
      extras: null,
      actions: NO_ACTIONS,
    },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Share" }));
  expect(writeText).toHaveBeenLastCalledWith(
    expect.stringMatching(
      new RegExp(`#/play/aldol-addition-base@${String(reaction.reactionVersion)}$`),
    ),
  );
  practice.unmount();
  renderDailySummary();
  await fireEvent.click(screen.getByRole("button", { name: "Share" }));
  expect(writeText).toHaveBeenLastCalledWith(expect.stringMatching(/#\/daily$/));
});

test("the first finished run: the progress line, and the app-browser bar told", () => {
  const told = vi.fn();
  window.addEventListener("arrowpush:first-finished-view", told);
  const extras = {
    watchOutRows: [],
    relatedCards: [],
    masteryBefore: null,
    masteryAfter: 100,
    isFirstFinishedRun: true,
    offersHowToTap: true,
  };
  render(RunSummary, {
    props: {
      reaction: exampleSessionReaction("sn2-hydroxide-bromomethane"),
      stepResults: [stepOf("firstTry")],
      daily: null,
      extras,
      actions: NO_ACTIONS,
    },
  });
  expect(screen.getByText(/Your progress is saved in this browser on this device/)).toBeTruthy();
  expect(told).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("link", { name: "New here? How to tap" })).toBeTruthy();
  window.removeEventListener("arrowpush:first-finished-view", told);
});

test("later runs have no progress line", () => {
  render(RunSummary, {
    props: {
      reaction: exampleSessionReaction("sn2-hydroxide-bromomethane"),
      stepResults: [stepOf("firstTry")],
      daily: null,
      extras: {
        watchOutRows: [],
        relatedCards: [],
        masteryBefore: 100,
        masteryAfter: 100,
        isFirstFinishedRun: false,
        offersHowToTap: false,
      },
      actions: NO_ACTIONS,
    },
  });
  expect(screen.queryByText(/Your progress is saved/)).toBeNull();
});
