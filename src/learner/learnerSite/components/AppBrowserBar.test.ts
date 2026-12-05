// @vitest-environment jsdom
/** Component tests for the app-browser bar (SPEC §5, "Keeping progress"). */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { FIRST_FINISHED_VIEW_EVENT } from "../model/keepingProgressView.js";
import AppBrowserBar from "./AppBrowserBar.svelte";

const INSTAGRAM_ANDROID =
  "Mozilla/5.0 (Linux; Android 13; Pixel 7 Build/TQ3A; wv) AppleWebKit/537.36 (KHTML, like " +
  "Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36 Instagram 312.0.0.32.112 Android";
const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/120.0.0.0 Mobile Safari/537.36";
const ADDRESS = "https://arrowpushing.com/#/";

test("in Instagram's browser on Android: the notice, Copy link and Open in Chrome", () => {
  render(AppBrowserBar, { props: { userAgent: INSTAGRAM_ANDROID, pageAddress: () => ADDRESS } });
  expect(screen.getByRole("status").textContent).toContain("You're in Instagram's browser.");
  expect(screen.getByRole("button", { name: "Copy link" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Open in Chrome" }).getAttribute("href")).toBe(
    "intent://arrowpushing.com/#Intent;scheme=https;package=com.android.chrome;end",
  );
});

test("closed, it comes back once on the first finished view", async () => {
  render(AppBrowserBar, { props: { userAgent: INSTAGRAM_ANDROID, pageAddress: () => ADDRESS } });
  await fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByRole("status")).toBeNull();
  window.dispatchEvent(new Event(FIRST_FINISHED_VIEW_EVENT));
  expect(await screen.findByRole("status")).toBeTruthy();
  await fireEvent.click(screen.getByRole("button", { name: "Close" }));
  window.dispatchEvent(new Event(FIRST_FINISHED_VIEW_EVENT));
  await Promise.resolve();
  expect(screen.queryByRole("status")).toBeNull();
});

test("nothing in the learner's own browser", () => {
  render(AppBrowserBar, { props: { userAgent: CHROME_ANDROID, pageAddress: () => ADDRESS } });
  expect(screen.queryByRole("status")).toBeNull();
});
