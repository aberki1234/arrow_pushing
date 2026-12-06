/** Tests for masterView.ts: the route map, the week page's content, time left and the Archive. */
import { describe, expect, test } from "vitest";
import type {
  Catalogue,
  CatalogueEntry,
  CatalogueMasterChallenge,
  SchemeState,
} from "../../../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../../learnerProgress/learnerProgress.js";
import { masterWeekProgress } from "../../masterWeeks/masterWeeks.js";
import {
  masterArchiveCards,
  masterMapColumnCount,
  masterMapLayout,
  masterRouteMap,
  masterTimeLeftText,
  masterWeekView,
} from "./masterView.js";

function state(mappedSmiles: string): SchemeState {
  return { mappedSmiles, mapNumberToCoordinates: { "1": [0, 0] } };
}

function entry(reactionSlug: string, title: string): CatalogueEntry {
  return {
    reactionSlug,
    latestReactionVersion: 1,
    reactionVersionToContentHash: { "1": "0".repeat(64) },
    title,
    subtitle: null,
    reactionClasses: ["substitution"],
    difficultyTier: 1,
    dailyPuzzleEligible: true,
    conditionsLabel: `${title} conditions`,
    startState: state(`[C:1]${reactionSlug}`),
  };
}

const ROUTE: CatalogueMasterChallenge = {
  challengeSlug: "route",
  title: "A route",
  goal: "Three steps.",
  steps: [
    { reactionSlug: "first", productState: state("[C:1]first-product") },
    { reactionSlug: "second", productState: state("[C:1]second-product") },
    {
      reactionSlug: "third",
      notDrawnBefore: ["Swern [O]"],
      notDrawnAfter: ["H₂, Pd/C", "TBAF"],
      productState: state("[C:1]third-product"),
    },
  ],
  targetState: state("[C:1]target"),
  debrief: "Done.",
};

const CATALOGUE: Catalogue = {
  formatVersion: 1,
  builtAt: "2026-12-01T10:00:00Z",
  reactions: [entry("first", "First"), entry("second", "Second"), entry("third", "Third")],
  dateToDailyReactionVersionRef: {},
  masterChallenges: [ROUTE],
  weekStartToMasterChallengeSlug: { "2026-11-22": "route", "2026-11-29": null },
  unshownMasterChallengeSlugs: ["route"],
};

function doneRun(masterStepRef: string): RunRecord {
  return {
    reactionVersionRef: "first@1",
    mode: "master",
    startedAt: "2026-12-07T10:00:00Z",
    stepResults: [
      {
        stepKey: "a",
        stepOutcome: "firstTry",
        attemptCount: 1,
        hintsUsed: 0,
        feedbackIdsShown: [],
      },
    ],
    masterStepRef,
  };
}

/** Each item as one line, for comparing whole maps. */
function mapLines(runs: readonly RunRecord[]): string[] {
  const progress = masterWeekProgress(ROUTE, "2026-12-06", runs);
  return masterRouteMap(CATALOGUE, ROUTE, "2026-12-06", progress).map((item) => {
    switch (item.itemKind) {
      case "structure": {
        const hidden = `? after step ${String(item.hiddenUntilStep)}`;
        return `${item.isTarget ? "target" : "structure"} ${item.state?.mappedSmiles ?? hidden}`;
      }
      case "notDrawn":
        return `not drawn: ${item.conditionLines.join(" / ")}`;
      case "step":
        return [
          `step ${String(item.stepNumber)} ${item.status} ${item.conditionsLabel ?? ""}`,
          `${item.reactionTitle ?? "(unnamed)"} ${item.stepHash}`,
          ...(item.preparesReagent ? [`reagent ${item.reagentState?.mappedSmiles ?? "?"}`] : []),
        ].join(" ");
    }
  });
}

describe("masterRouteMap", () => {
  test("before any step: the start, then every product hidden behind its step", () => {
    expect(mapLines([])).toEqual([
      "structure [C:1]first",
      "step 1 open First conditions (unnamed) #/master/week/2026-12-06/step/1",
      "structure ? after step 1",
      "step 2 locked Second conditions (unnamed) #/master/week/2026-12-06/step/2",
      "structure ? after step 2",
      "not drawn: Swern [O]",
      "structure ? after step 2",
      "step 3 locked Third conditions (unnamed) #/master/week/2026-12-06/step/3",
      "structure ? after step 3",
      "not drawn: H₂, Pd/C / TBAF",
      "target [C:1]target",
    ]);
  });

  test("a done step shows its name and product, and the start after its not-drawn arrows", () => {
    const lines = mapLines([doneRun("2026-12-06/1"), doneRun("2026-12-06/2")]);
    expect(lines.slice(1, 7)).toEqual([
      "step 1 done First conditions First #/master/week/2026-12-06/step/1",
      "structure [C:1]first-product",
      "step 2 done Second conditions Second #/master/week/2026-12-06/step/2",
      "structure [C:1]second-product",
      "not drawn: Swern [O]",
      "structure [C:1]third",
    ]);
  });
});

test("a step's start is drawn after the previous step's not-drawn arrows, too", () => {
  // Periplanone B puts its MCPBA workup after the cuprate step (notDrawnAfter), not before the
  // vinyllithium step; the vinyllithium step's start must still follow the dashed arrow.
  const afterFirst: CatalogueMasterChallenge = {
    ...ROUTE,
    steps: [
      { ...ROUTE.steps[0], reactionSlug: "first", notDrawnAfter: ["MCPBA"] },
      ...ROUTE.steps.slice(1),
    ],
  };
  const progress = masterWeekProgress(afterFirst, "2026-12-06", [doneRun("2026-12-06/1")]);
  const items = masterRouteMap(CATALOGUE, afterFirst, "2026-12-06", progress);
  const kinds = items.map((item) =>
    item.itemKind === "structure" ? `structure ${item.state?.mappedSmiles ?? "?"}` : item.itemKind,
  );
  expect(kinds.slice(0, 6)).toEqual([
    "structure [C:1]first",
    "step",
    "structure [C:1]first-product",
    "notDrawn",
    "structure [C:1]second",
    "step",
  ]);
});

// MacMillan's minfiensine (owner, 2026-12-06): the catalyst and propynal form the iminium ion
// that the next step's diene reacts with. Its file draws only the reacting molecules, so the
// map keeps it off the line: its product rides on its arrow, and the next arrow follows.
const withReagent: CatalogueMasterChallenge = {
  ...ROUTE,
  steps: [
    ROUTE.steps[0] as CatalogueMasterChallenge["steps"][number],
    { reactionSlug: "second", preparesReagent: true, productState: state("[C:1]reagent") },
    ROUTE.steps[2] as CatalogueMasterChallenge["steps"][number],
  ],
};
const linesOf = (runs: readonly RunRecord[]): string[] =>
  masterRouteMap(
    CATALOGUE,
    withReagent,
    "2026-12-06",
    masterWeekProgress(withReagent, "2026-12-06", runs),
  ).map((item) => {
    if (item.itemKind === "step") {
      const reagent = item.preparesReagent
        ? ` reagent ${item.reagentState?.mappedSmiles ?? "?"}`
        : "";
      return `step ${String(item.stepNumber)}${reagent}`;
    }
    return item.itemKind === "structure"
      ? `structure ${item.state?.mappedSmiles ?? "?"}`
      : item.itemKind;
  });

test("a reagent step: not on the line; its product is on its arrow once done", () => {
  expect(linesOf([doneRun("2026-12-06/1")]).slice(0, 5)).toEqual([
    "structure [C:1]first",
    "step 1",
    "structure [C:1]first-product",
    "step 2 reagent ?",
    "notDrawn",
  ]);
  const done = linesOf([doneRun("2026-12-06/1"), doneRun("2026-12-06/2")]);
  expect(done.slice(3, 6)).toEqual([
    "step 2 reagent [C:1]reagent",
    "notDrawn",
    "structure [C:1]third",
  ]);
});

test("a reagent step: its arrow and the next step's share one place in the layout", () => {
  const third = { reactionSlug: "third", productState: state("[C:1]third-product") };
  const plain: CatalogueMasterChallenge = {
    ...withReagent,
    steps: [withReagent.steps[0], withReagent.steps[1], third].filter((step) => step !== undefined),
  };
  const progress = masterWeekProgress(plain, "2026-12-06", []);
  const cells = masterMapLayout(masterRouteMap(CATALOGUE, plain, "2026-12-06", progress), 3);
  const kinds = cells.map((cell) =>
    cell.cellKind === "structure"
      ? "structure"
      : cell.arrows.map((arrow) => arrow.itemKind).join("+"),
  );
  expect(kinds).toEqual(["structure", "step", "structure", "step+step", "structure"]);
});

test("a route ending on its last product shows the target there, not in a cell of its own", () => {
  // Periplanone B: step 12's product is the target. With no arrow after it, a separate target cell
  // would hang unconnected at the end of the snake.
  const endsOnProduct: CatalogueMasterChallenge = {
    ...ROUTE,
    steps: ROUTE.steps.slice(0, 2),
  };
  const progress = masterWeekProgress(endsOnProduct, "2026-12-06", []);
  const items = masterRouteMap(CATALOGUE, endsOnProduct, "2026-12-06", progress);
  const last = items[items.length - 1];
  expect(items.filter((item) => item.itemKind === "structure")).toHaveLength(3);
  expect(last?.itemKind === "structure" && last.isTarget).toBe(true);
  expect(items[items.length - 2]?.itemKind).toBe("step");
});

describe("masterMapLayout", () => {
  // Synfacts' layout (owner, 2026-12-05): a snake of rows, left to right, then right to left,
  // joined by a down arrow under the row's last structure; fewer columns on a narrower screen.
  const progress = masterWeekProgress(ROUTE, "2026-12-06", []);
  const items = masterRouteMap(CATALOGUE, ROUTE, "2026-12-06", progress);
  const cells = (columnCount: number): string[] =>
    masterMapLayout(items, columnCount).map((cell) => {
      const place = `${String(cell.gridRow)},${String(cell.gridColumn)}`;
      return cell.cellKind === "structure"
        ? `structure ${place}`
        : `${cell.direction} ${place} ${cell.arrows.map((arrow) => arrow.itemKind).join("+")}`;
    });

  test("three columns: a row to the right, a down arrow, then a row to the left", () => {
    expect(cells(3)).toEqual([
      "structure 1,1",
      "right 1,2 step",
      "structure 1,3",
      "right 1,4 step",
      "structure 1,5",
      "down 2,5 notDrawn",
      "structure 3,5",
      "left 3,4 step",
      "structure 3,3",
      "left 3,2 notDrawn",
      "structure 3,1",
    ]);
  });

  test("two columns snake the same way", () => {
    expect(cells(2).filter((cell) => !cell.startsWith("structure"))).toEqual([
      "right 1,2 step",
      "down 2,3 step",
      "left 3,2 notDrawn",
      "down 4,1 step",
      "right 5,2 notDrawn",
    ]);
  });

  test("one column: every arrow points down", () => {
    expect(cells(1).filter((cell) => !cell.startsWith("structure"))).toEqual([
      "down 2,1 step",
      "down 4,1 step",
      "down 6,1 notDrawn",
      "down 8,1 step",
      "down 10,1 notDrawn",
    ]);
  });
});

describe("masterMapColumnCount", () => {
  test.each([
    [1100, 3],
    [900, 3],
    [700, 2],
    [560, 2],
    [400, 1],
  ])("a map %i px wide has %i columns", (width, columnCount) => {
    expect(masterMapColumnCount(width)).toBe(columnCount);
  });
});

describe("masterWeekView", () => {
  test("this week shows the challenge from the unshown order, numbered on from the frozen", () => {
    const view = masterWeekView(CATALOGUE, "2026-12-06", "2026-12-06", []);
    expect(view).toMatchObject({ viewKind: "challenge", weekNumber: 3, isCurrent: true });
  });

  test("an earlier week is shown as it was; a week without a challenge says so", () => {
    expect(masterWeekView(CATALOGUE, "2026-11-22", "2026-12-06", [])).toMatchObject({
      viewKind: "challenge",
      weekNumber: 1,
      isCurrent: false,
    });
    expect(masterWeekView(CATALOGUE, "2026-11-29", "2026-12-06", [])).toEqual({
      viewKind: "noChallenge",
      weekStart: "2026-11-29",
    });
  });

  test("a later week has not started, whatever the queue holds", () => {
    expect(masterWeekView(CATALOGUE, "2026-12-13", "2026-12-06", [])).toEqual({
      viewKind: "notStarted",
    });
  });
});

test.each([
  ["2026-12-06T00:00:00Z", "7 days left"],
  ["2026-12-11T12:00:00Z", "1 day left"],
  ["2026-12-12T19:30:00Z", "4 h left"],
  ["2026-12-12T23:30:00Z", "30 min left"],
])("at %s: %s", (momentText, text) => {
  expect(masterTimeLeftText(new Date(momentText))).toBe(text);
});

test("the Archive lists earlier weeks with a challenge, newest first", () => {
  const cards = masterArchiveCards(CATALOGUE, [doneRun("2026-11-22/1")], "2026-12-13");
  expect(cards.map((card) => [card.weekStart, card.weekNumber, card.title])).toEqual([
    ["2026-12-06", 3, "A route"],
    ["2026-11-22", 1, "A route"],
  ]);
  expect(cards[1]?.progress.steps[0]?.status).toBe("done");
  expect(cards[0]?.stepCount).toBe(3);
});
