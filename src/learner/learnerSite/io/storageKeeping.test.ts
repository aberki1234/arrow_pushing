/** Tests for storageKeeping.ts. */
import { expect, test } from "vitest";
import { storageKeeperFor } from "./storageKeeping.js";

const CHROME_ANDROID =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) " +
  "Chrome/120.0.0.0 Mobile Safari/537.36";
const FIREFOX_ANDROID = "Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0";

test("in a Chromium browser it asks the browser to keep the storage", () => {
  let asks = 0;
  const keeper = storageKeeperFor(CHROME_ANDROID, {
    persist: () => {
      asks += 1;
      return Promise.resolve(true);
    },
  });
  keeper?.();
  expect(asks).toBe(1);
});

test("not in Firefox, nor where the browser has no storage manager", () => {
  const storage = { persist: (): Promise<boolean> => Promise.resolve(true) };
  expect(storageKeeperFor(FIREFOX_ANDROID, storage)).toBeUndefined();
  expect(storageKeeperFor(CHROME_ANDROID, undefined)).toBeUndefined();
});

test("a refusal or a failure is ignored", async () => {
  const keeper = storageKeeperFor(CHROME_ANDROID, {
    persist: () => Promise.reject(new Error("no")),
  });
  expect(() => keeper?.()).not.toThrow();
  await Promise.resolve();
});
