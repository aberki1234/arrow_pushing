// @vitest-environment jsdom
/**
 * Component tests for the Share button (SPEC §5, "Share button"): it copies the link to the
 * clipboard and says so; where the clipboard is refused, it shows the link to copy by hand.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { afterEach, expect, test, vi } from "vitest";
import ShareButton from "./ShareButton.svelte";

function giveClipboard(writeText: (text: string) => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

afterEach(() => {
  Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
  window.location.hash = "";
});

test("Share copies the full link and says it was copied", async () => {
  window.location.hash = "#/learn/curved-arrows";
  const writeText = vi.fn(() => Promise.resolve());
  giveClipboard(writeText);
  render(ShareButton, { props: { shareHash: "#/play/aldol-addition-base@3" } });
  await fireEvent.click(screen.getByRole("button", { name: "Share" }));
  expect(writeText).toHaveBeenCalledWith(
    `${window.location.origin}/?via=share#/play/aldol-addition-base@3`,
  );
  // Announced politely, but not as a second role="status": the feedback panel is the step
  // screen's status.
  expect((await screen.findByText("Link copied")).getAttribute("aria-live")).toBe("polite");
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("where the clipboard is refused, the link is shown to copy by hand", async () => {
  giveClipboard(() => Promise.reject(new Error("refused")));
  render(ShareButton, { props: { shareHash: "#/daily" } });
  await fireEvent.click(screen.getByRole("button", { name: "Share" }));
  const linkBox = await screen.findByRole<HTMLInputElement>("textbox", { name: "Link to share" });
  expect(linkBox.value).toBe(`${window.location.origin}/?via=share#/daily`);
  expect(linkBox.readOnly).toBe(true);
  expect(screen.queryByText("Link copied")).toBeNull();
});

test("without a clipboard at all, the link is shown to copy by hand", async () => {
  render(ShareButton, { props: { shareHash: "#/daily" } });
  await fireEvent.click(screen.getByRole("button", { name: "Share" }));
  expect(await screen.findByRole("textbox", { name: "Link to share" })).toBeTruthy();
});
