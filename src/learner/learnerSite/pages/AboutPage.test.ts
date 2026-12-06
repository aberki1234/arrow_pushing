// @vitest-environment jsdom
/**
 * Component tests for the About page (#/about, 2026-11-27): where the source code is (the AGPL
 * asks that the site's users be offered it), the two licences, and the credits.
 */
import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { SOURCE_CODE_ADDRESS } from "../model/siteNavigation.js";
import AboutPage from "./AboutPage.svelte";

function hrefOf(linkName: RegExp): string | null {
  return screen.getByRole("link", { name: linkName }).getAttribute("href");
}

test("links to the source code and says the site is open source under the AGPL", () => {
  render(AboutPage, { props: { createAddress: null } });
  expect(hrefOf(/source code/i)).toBe(SOURCE_CODE_ADDRESS);
  expect(document.body.textContent).toContain("GNU Affero General Public License");
});

test("links each licence's full text: AGPL for the code, CC BY-SA 4.0 for the reactions", () => {
  render(AboutPage, { props: { createAddress: null } });
  expect(hrefOf(/AGPL-3\.0-or-later/)).toBe(`${SOURCE_CODE_ADDRESS}/blob/main/LICENSE`);
  expect(hrefOf(/CC BY-SA 4\.0/)).toBe(`${SOURCE_CODE_ADDRESS}/blob/main/content/LICENSE`);
});

test("credits the author, the reactions' authors, the textbook and the software", () => {
  render(AboutPage, { props: { createAddress: null } });
  const credits = screen.getByRole("heading", { name: "Credits" }).closest("section");
  // As displayed: the source's line breaks collapse to single spaces.
  const creditsText = (credits?.textContent ?? "").replace(/\s+/g, " ");
  for (const credit of ["Maksim Lisau", "named on each reaction", "Clayden", "RDKit", "Ketcher"]) {
    expect(creditsText).toContain(credit);
  }
});

test("invites contributions through Create when its address is known", () => {
  render(AboutPage, { props: { createAddress: "https://create.arrowpushing.com" } });
  expect(hrefOf(/write a reaction in Create/i)).toBe("https://create.arrowpushing.com/");
  expect(hrefOf(/report a problem/i)).toBe(`${SOURCE_CODE_ADDRESS}/issues`);
});

test("leaves the Create link out when its address is unknown", () => {
  render(AboutPage, { props: { createAddress: null } });
  expect(screen.queryByRole("link", { name: /write a reaction in Create/i })).toBeNull();
});

test("the privacy note says exactly what the weekly ping sends and links to the toggle", () => {
  render(AboutPage, { props: { createAddress: null } });
  const privacy = screen.getByRole("heading", { name: "Privacy" }).closest("section");
  const privacyText = (privacy?.textContent ?? "").replace(/\s+/g, " ");
  for (const statement of [
    "no cookies",
    "once a week",
    "the week (in UTC)",
    "whether you also played the week before",
    "the week you first played",
    "whether you first came through a link someone shared",
    "?via=share",
    "no identifier",
    "stay in this browser",
  ]) {
    expect(privacyText).toContain(statement);
  }
  expect(screen.getByRole("link", { name: /Progress page/ }).getAttribute("href")).toBe(
    "#/progress",
  );
});

test("the privacy note says a Create account can be deleted, and what stays", () => {
  render(AboutPage, { props: { createAddress: null } });
  const privacy = screen.getByRole("heading", { name: "Privacy" }).closest("section");
  const privacyText = (privacy?.textContent ?? "").replace(/\s+/g, " ");
  for (const statement of [
    "delete your account",
    "Your account",
    "unpublished",
    "published reactions stay",
    "CC BY-SA 4.0",
  ]) {
    expect(privacyText).toContain(statement);
  }
});

test("the privacy note says the browser's name is read on the device only (SPEC §5)", () => {
  render(AboutPage, { props: { createAddress: null } });
  const privacy = screen.getByRole("heading", { name: "Privacy" }).closest("section");
  const privacyText = (privacy?.textContent ?? "").replace(/\s+/g, " ");
  expect(privacyText).toContain("reads your browser's name on your device");
  expect(privacyText).toContain("sends nothing about it");
});

test("the privacy note says what the feedback form sends and that the message is public", () => {
  render(AboutPage, { props: { createAddress: null } });
  const privacy = screen.getByRole("heading", { name: "Privacy" }).closest("section");
  const privacyText = (privacy?.textContent ?? "").replace(/\s+/g, " ");
  for (const statement of [
    "The Feedback form sends only what you see in it",
    "Your message is posted publicly as an issue on GitHub",
    "the screenshot is not, and only the site's owner sees it",
    "is never stored",
  ]) {
    expect(privacyText).toContain(statement);
  }
});
