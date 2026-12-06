// @vitest-environment jsdom
/**
 * Component tests for Master's week page and Archive (SPEC §1 "Master"): the wiring of the route
 * map, Your run, the debrief and the strip. The rules are tested in learner/masterWeeks/ and
 * model/masterView.ts.
 */
import { render, screen, within } from "@testing-library/svelte";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Catalogue, readCatalogue } from "../../../core/catalogue/catalogueReading.js";
import {
  PROGRESS_STORAGE_KEY,
  emptyProgress,
  readProgress,
  withRun,
  writeProgress,
} from "../../learnerProgress/learnerProgress.js";
import { runOf, stepOf } from "../../../testSupport/progressExamples.js";
import { exampleLearnCatalogue } from "../../../testSupport/trackEdits.js";
import { browserStorage } from "../io/browserStorage.js";
import MasterArchivePage from "./MasterArchivePage.svelte";
import MasterWeekPage from "./MasterWeekPage.svelte";

const ROUTE = {
  challengeSlug: "route",
  title: "A two-step route",
  goal: "SN2, then a Wittig reaction.",
  steps: [
    { reactionSlug: "sn2-hydroxide-bromomethane" },
    { reactionSlug: "wittig-methylenation-cyclohexanone" },
  ],
  debrief: "**What happened.** Two steps.",
};

function masterCatalogue(): Catalogue {
  return readCatalogue({
    ...exampleLearnCatalogue(),
    masterChallenges: [ROUTE],
    weekStartToMasterChallengeSlug: { "2026-11-29": "route" },
    unshownMasterChallengeSlugs: [],
  });
}

function saveStepRun(stepNumber: number): void {
  const run = runOf("sn2-hydroxide-bromomethane@1", "2026-12-01T09:00:00Z", [stepOf("firstTry")]);
  const progress = withRun(emptyProgress(), {
    ...run,
    mode: "master",
    masterStepRef: `2026-11-29/${String(stepNumber)}`,
  });
  writeProgress(browserStorage, progress);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-02T12:00:00Z"));
  browserStorage.removeItem(PROGRESS_STORAGE_KEY);
});

afterEach(() => {
  vi.useRealTimers();
});

test("this week shows its challenge, the open step and the hidden names", () => {
  render(MasterWeekPage, { props: { catalogue: masterCatalogue() } });
  expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("A two-step route");
  expect(screen.getByText("Week 1")).toBeTruthy();
  const map = screen.getByRole("group", { name: "Route map" });
  expect(
    within(map)
      .getByRole("link", { name: /Step 1/ })
      .getAttribute("href"),
  ).toBe("#/master/week/2026-11-29/step/1");
  expect(within(map).queryByText("SN2 substitution")).toBeNull();
  expect(screen.getByText("Unlocks when every step is done.")).toBeTruthy();
});

test("a done step is named on the map and in Your run; the next step opens", () => {
  saveStepRun(1);
  render(MasterWeekPage, { props: { catalogue: masterCatalogue() } });
  const map = screen.getByRole("group", { name: "Route map" });
  expect(within(map).getByText("SN2 substitution")).toBeTruthy();
  expect(within(map).getByRole("link", { name: /Step 2/ })).toBeTruthy();
  expect(screen.getByText("3 / 3")).toBeTruthy();
});

test("a step that prepares a reagent draws its product on its arrow once done", () => {
  const reagentState = masterCatalogue().reactions[0]?.startState;
  const catalogue = readCatalogue({
    ...exampleLearnCatalogue(),
    masterChallenges: [
      {
        ...ROUTE,
        steps: [
          ROUTE.steps[0],
          { ...ROUTE.steps[1], preparesReagent: true, productState: reagentState },
          ROUTE.steps[0],
        ],
      },
    ],
    weekStartToMasterChallengeSlug: { "2026-11-29": "route" },
    unshownMasterChallengeSlugs: [],
  });
  const reagentName = { name: "Reagent made in step 2" };
  saveStepRun(1);
  const { unmount } = render(MasterWeekPage, { props: { catalogue } });
  expect(screen.queryByRole("img", reagentName)).toBeNull();
  unmount();
  const run = runOf("wittig-methylenation-cyclohexanone@1", "2026-12-01T10:00:00Z", [
    stepOf("firstTry"),
  ]);
  writeProgress(
    browserStorage,
    withRun(readProgress(browserStorage), {
      ...run,
      mode: "master",
      masterStepRef: "2026-11-29/2",
    }),
  );
  render(MasterWeekPage, { props: { catalogue } });
  expect(screen.getByRole("img", reagentName)).toBeTruthy();
});

test("a finished week shows Share and the debrief", () => {
  saveStepRun(1);
  const progress = withRun(
    JSON.parse(browserStorage.getItem(PROGRESS_STORAGE_KEY) ?? "{}") as ReturnType<
      typeof emptyProgress
    >,
    {
      ...runOf("wittig-methylenation-cyclohexanone@1", "2026-12-01T10:00:00Z", [
        stepOf("firstTry"),
      ]),
      mode: "master",
      masterStepRef: "2026-11-29/2",
    },
  );
  writeProgress(browserStorage, progress);
  render(MasterWeekPage, { props: { catalogue: masterCatalogue() } });
  expect(screen.getByRole("button", { name: /Share/ })).toBeTruthy();
  expect(screen.getByText("What happened.").tagName).toBe("STRONG");
  expect(screen.getByText(/Weekly streak 1/)).toBeTruthy();
  // A tile of the strip opens its week (SPEC §1 "Master").
  expect(screen.getByRole("link", { name: /now/ }).getAttribute("href")).toBe(
    "#/master/week/2026-11-29",
  );
});

test("a later week has not started, and the Archive lists earlier weeks only", () => {
  render(MasterWeekPage, { props: { catalogue: masterCatalogue(), weekStart: "2026-12-06" } });
  expect(screen.getByText("This week has not started yet")).toBeTruthy();
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
  render(MasterArchivePage, { props: { catalogue: masterCatalogue() } });
  expect(screen.getByRole("link", { name: "Open map" }).getAttribute("href")).toBe(
    "#/master/week/2026-11-29",
  );
});

test("the Archive is a button, shown once there is an earlier week", () => {
  render(MasterWeekPage, { props: { catalogue: masterCatalogue() } });
  expect(screen.queryByRole("link", { name: /Archive/ })).toBeNull();
  vi.setSystemTime(new Date("2026-12-08T12:00:00Z"));
  const withNextWeek = readCatalogue({
    ...masterCatalogue(),
    masterChallenges: [ROUTE, { ...ROUTE, challengeSlug: "second", title: "Second route" }],
    unshownMasterChallengeSlugs: ["second"],
  });
  render(MasterWeekPage, { props: { catalogue: withNextWeek } });
  const archive = screen.getByRole("link", { name: "Archive" });
  expect(archive.getAttribute("href")).toBe("#/master/archive");
  expect(archive.classList.contains("btn")).toBe(true);
});
