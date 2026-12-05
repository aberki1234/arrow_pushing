/** Tests for keepingProgressView.ts. */
import { expect, test } from "vitest";
import {
  APP_BROWSER_BAR_SHOWN,
  PROGRESS_LINE_TEXT,
  appBrowserBarText,
  atFirstFinishedView,
  dismissedBar,
} from "./keepingProgressView.js";

test("the bar names the app", () => {
  expect(appBrowserBarText("Instagram")).toBe(
    "You're in Instagram's browser. Progress saved here stays here: open ArrowPush in your own " +
      "browser to keep it.",
  );
});

test("the line for everyone", () => {
  expect(PROGRESS_LINE_TEXT).toBe(
    "Your progress is saved in this browser on this device. Bookmark arrowpushing.com to come " +
      "back to it.",
  );
});

test("dismissed, the bar comes back once, on the first finished view", () => {
  const dismissed = dismissedBar(APP_BROWSER_BAR_SHOWN);
  expect(dismissed.isShown).toBe(false);
  const back = atFirstFinishedView(dismissed);
  expect(back.isShown).toBe(true);
  expect(atFirstFinishedView(dismissedBar(back)).isShown).toBe(false);
});

test("a bar still shown stays shown at the first finished view", () => {
  expect(atFirstFinishedView(APP_BROWSER_BAR_SHOWN)).toEqual(APP_BROWSER_BAR_SHOWN);
});
