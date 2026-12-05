// @vitest-environment jsdom
/**
 * Component tests for a Master step (SPEC §1 "Master"): a step opens only after the one before,
 * and a week without the step says so. Playing is StepPlay's and learnerRun.ts's, tested there.
 */
import { render, screen } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { readCatalogue } from "../../../core/catalogue/catalogueReading.js";
import { PROGRESS_STORAGE_KEY } from "../../learnerProgress/learnerProgress.js";
import { exampleLearnCatalogue } from "../../../testSupport/trackEdits.js";
import { browserStorage } from "../io/browserStorage.js";
import MasterStepRun from "./MasterStepRun.svelte";

const CATALOGUE = readCatalogue({
  ...exampleLearnCatalogue(),
  masterChallenges: [
    {
      challengeSlug: "route",
      title: "A two-step route",
      goal: "Two steps.",
      steps: [
        { reactionSlug: "sn2-hydroxide-bromomethane" },
        { reactionSlug: "wittig-methylenation-cyclohexanone" },
      ],
      debrief: "Done.",
    },
  ],
  weekStartToMasterChallengeSlug: { "2026-11-29": "route" },
  unshownMasterChallengeSlugs: [],
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
  browserStorage.removeItem(PROGRESS_STORAGE_KEY);
});

afterEach(() => {
  vi.useRealTimers();
});

test("a step after one not done is locked, with the way back to the map", () => {
  render(MasterStepRun, {
    props: { catalogue: CATALOGUE, weekStart: "2026-11-29", stepNumber: 2 },
  });
  expect(screen.getByText("Step 2 is locked")).toBeTruthy();
  expect(screen.getByRole("link", { name: "Back to the map" }).getAttribute("href")).toBe(
    "#/master/week/2026-11-29",
  );
});

test("a step the week does not have, or a week not started, is not available", () => {
  render(MasterStepRun, {
    props: { catalogue: CATALOGUE, weekStart: "2026-11-29", stepNumber: 5 },
  });
  expect(screen.getByText("This step is not available")).toBeTruthy();
  render(MasterStepRun, {
    props: { catalogue: CATALOGUE, weekStart: "2026-12-06", stepNumber: 1 },
  });
  expect(screen.getAllByText("This step is not available")).toHaveLength(2);
});
