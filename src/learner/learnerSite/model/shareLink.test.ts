/** Tests for shareLink.ts: the link the Share button copies. */
import { expect, test } from "vitest";
import { shareAddressOf, shareHashOf } from "./shareLink.js";

test("a reaction played outside the daily shares the version being played", () => {
  expect(
    shareHashOf({ isDaily: false, reactionSlug: "aldol-addition-base", reactionVersion: 3 }),
  ).toBe("#/play/aldol-addition-base@3");
});

test("the daily puzzle shares the daily, so the hidden name is not given away", () => {
  expect(
    shareHashOf({ isDaily: true, reactionSlug: "aldol-addition-base", reactionVersion: 3 }),
  ).toBe("#/daily");
});

test("the address keeps the site's path and query and replaces the hash", () => {
  expect(shareAddressOf("https://arrowpushing.com/#/play/a@1", "#/daily")).toBe(
    "https://arrowpushing.com/#/daily",
  );
  expect(shareAddressOf("http://localhost:5173/sub/?x=1#/learn/f1", "#/play/b@2")).toBe(
    "http://localhost:5173/sub/?x=1#/play/b@2",
  );
  expect(shareAddressOf("https://arrowpushing.com/", "#/daily")).toBe(
    "https://arrowpushing.com/#/daily",
  );
});
