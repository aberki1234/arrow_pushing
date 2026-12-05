// @vitest-environment jsdom
/** Component tests for Start here's level choice (SPEC §5, "Start here"). */
import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
import { exampleLearnCatalogue } from "../../../testSupport/trackEdits.js";
import StartLevelPage from "./StartLevelPage.svelte";

const CATALOGUE: Catalogue = {
  ...exampleLearnCatalogue(),
  startHere: {
    tutorialReactionSlug: "sn2-hydroxide-bromomethane",
    levels: [
      {
        startHereLevelSlug: "starting-out",
        name: "Starting out",
        description: "First year: curved arrows.",
        suggestedStarterDeckSlug: "first-mechanisms",
        suggestedTrackSlug: "first-mechanisms",
      },
    ],
  },
};

test("each level and Not sure lead to My decks with the deck suggested", () => {
  render(StartLevelPage, { props: { catalogue: CATALOGUE } });
  expect(
    screen.getByRole("heading", { name: "Where are you with organic chemistry?" }),
  ).toBeTruthy();
  for (const name of [/Starting out/, /Not sure/]) {
    expect(screen.getByRole("link", { name }).getAttribute("href")).toBe(
      "#/practice/decks?suggested=first-mechanisms",
    );
  }
});

test("a large Skip goes to the main site", () => {
  render(StartLevelPage, { props: { catalogue: CATALOGUE } });
  expect(screen.getByRole("link", { name: "Skip to the main site" }).getAttribute("href")).toBe(
    "#/",
  );
});

test("without Start here in the catalogue only the way to the site is offered", () => {
  render(StartLevelPage, { props: { catalogue: exampleLearnCatalogue() } });
  expect(screen.queryByRole("link", { name: /Not sure/ })).toBeNull();
  expect(screen.getByRole("link", { name: "Skip to the main site" })).toBeTruthy();
});
