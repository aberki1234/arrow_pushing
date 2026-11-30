/** Tests for shareLink.ts: the link the Share button copies, and spotting one when opened. */
import { expect, test } from "vitest";
import { sharedLinkOpening, shareAddressOf, shareHashOf } from "./shareLink.js";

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

test("the address keeps the path and query, marks the link shared, replaces the hash", () => {
  expect(shareAddressOf("https://arrowpushing.com/#/play/a@1", "#/daily")).toBe(
    "https://arrowpushing.com/?via=share#/daily",
  );
  expect(shareAddressOf("http://localhost:5173/sub/?x=1#/learn/f1", "#/play/b@2")).toBe(
    "http://localhost:5173/sub/?x=1&via=share#/play/b@2",
  );
  expect(shareAddressOf("https://arrowpushing.com/", "#/daily")).toBe(
    "https://arrowpushing.com/?via=share#/daily",
  );
});

test("sharing from a page opened through a shared link marks it once", () => {
  expect(shareAddressOf("https://arrowpushing.com/?via=share#/daily", "#/play/b@2")).toBe(
    "https://arrowpushing.com/?via=share#/play/b@2",
  );
});

test("an opened shared link is spotted, and its address given back without the mark", () => {
  expect(sharedLinkOpening("https://arrowpushing.com/?via=share#/play/b@2")).toEqual({
    openedSharedLink: true,
    addressWithoutMark: "https://arrowpushing.com/#/play/b@2",
  });
  expect(sharedLinkOpening("http://localhost:5173/sub/?x=1&via=share#/daily")).toEqual({
    openedSharedLink: true,
    addressWithoutMark: "http://localhost:5173/sub/?x=1#/daily",
  });
});

test("any other address is not a shared link", () => {
  for (const address of [
    "https://arrowpushing.com/#/play/b@2",
    "https://arrowpushing.com/?via=search#/",
    "https://arrowpushing.com/#/play/b@2?via=share",
  ]) {
    expect(sharedLinkOpening(address)).toEqual({
      openedSharedLink: false,
      addressWithoutMark: address,
    });
  }
});
