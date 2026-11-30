/**
 * Tests for sharedLinkArrival.ts: opening the site through a shared link (SPEC §5, shared-link
 * counter) marks a device that has not made a check yet, and the mark leaves the address bar.
 */
import { expect, test, vi } from "vitest";
import {
  attemptedWeeksOf,
  emptyProgress,
  readProgress,
  withAttemptedWeeks,
  writeProgress,
  type ProgressStorage,
} from "../../learnerProgress/learnerProgress.js";
import { noteSharedLinkArrival } from "./sharedLinkArrival.js";

function memoryStorage(): ProgressStorage {
  const keyToText = new Map<string, string>();
  return {
    getItem: (key): string | null => keyToText.get(key) ?? null,
    setItem: (key, value): void => {
      keyToText.set(key, value);
    },
    removeItem: (key): void => {
      keyToText.delete(key);
    },
  };
}

const SHARED_ADDRESS = "https://arrowpushing.com/?via=share#/play/b@2";

test("a new device opening a shared link is marked, and the address loses the mark", () => {
  const storage = memoryStorage();
  const replaceAddress = vi.fn();
  noteSharedLinkArrival(storage, SHARED_ADDRESS, replaceAddress);
  expect(attemptedWeeksOf(readProgress(storage))).toEqual({ arrivedThroughSharedLink: true });
  expect(replaceAddress).toHaveBeenCalledWith("https://arrowpushing.com/#/play/b@2");
});

test("a device that has already made a check is not marked", () => {
  const storage = memoryStorage();
  const played = withAttemptedWeeks(emptyProgress(), {
    firstAttemptedUtcWeek: "2026-W48",
    lastAttemptedUtcWeek: "2026-W48",
  });
  writeProgress(storage, played);
  const replaceAddress = vi.fn();
  noteSharedLinkArrival(storage, SHARED_ADDRESS, replaceAddress);
  expect(readProgress(storage)).toEqual(played);
  expect(replaceAddress).toHaveBeenCalledOnce();
});

test("an address without the mark changes neither progress nor the address", () => {
  const storage = memoryStorage();
  const replaceAddress = vi.fn();
  noteSharedLinkArrival(storage, "https://arrowpushing.com/#/play/b@2", replaceAddress);
  expect(storage.getItem("arrowpush.progress")).toBeNull();
  expect(replaceAddress).not.toHaveBeenCalled();
});
