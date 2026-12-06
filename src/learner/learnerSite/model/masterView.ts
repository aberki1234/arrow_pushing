/**
 * What Master's pages show (SPEC §1 "Master"): the route map, which week a page shows, the time
 * left and the Archive's cards. The rules of a learner's week are in learner/masterWeeks/.
 *
 * The route map (docs/schema-design.md §6.3): the first step's start state, then each step's
 * arrow and its product. "Not drawn" arrows (notDrawnBefore, notDrawnAfter) are dashed, with
 * their condition lines; after a step's notDrawnBefore comes its own start state. The target
 * ends the map when the challenge has one. No spoilers: a product appears once its step is
 * done, and a start state after "not drawn" arrows once the step before is done; a step's
 * reaction title appears once it is done. A step that prepares a reagent for the next step
 * (preparesReagent) has no structure on the line: its product is drawn on its arrow once done.
 */
import type {
  Catalogue,
  CatalogueAbbreviatedGroup,
  CatalogueEntry,
  CatalogueMasterChallenge,
  CatalogueMasterStep,
  SchemeState,
} from "../../../core/catalogue/catalogueReading.js";
import {
  addWeeks,
  masterCalendarWeeks,
  masterChallengeSlugForWeek,
} from "../../../core/catalogue/masterCalendar.js";
import { catalogueMasterChallenge } from "../../../core/catalogue/catalogueReading.js";
import type { RunRecord } from "../../learnerProgress/learnerProgress.js";
import {
  type MasterStepStatus,
  type MasterWeekProgress,
  masterWeekProgress,
} from "../../masterWeeks/masterWeeks.js";
import { siteRouteHash } from "./siteRoutes.js";

export type MasterMapItem =
  | {
      readonly itemKind: "structure";
      /** null: hidden behind a "?" box until `hiddenUntilStep` is done. */
      readonly state: SchemeState | null;
      readonly hiddenUntilStep: number | null;
      readonly abbreviatedGroups: readonly CatalogueAbbreviatedGroup[];
      readonly isTarget: boolean;
    }
  | { readonly itemKind: "notDrawn"; readonly conditionLines: readonly string[] }
  | {
      readonly itemKind: "step";
      readonly stepNumber: number;
      readonly status: MasterStepStatus;
      readonly conditionsLabel: string | undefined;
      /** The reaction's title once the step is done; null before. */
      readonly reactionTitle: string | null;
      readonly stepHash: string;
      /** A step that prepares the next step's reagent: no structure on the line. */
      readonly preparesReagent: boolean;
      /** That reagent, drawn on the arrow once the step is done; null otherwise. */
      readonly reagentState: SchemeState | null;
      readonly reagentAbbreviatedGroups: readonly CatalogueAbbreviatedGroup[];
    };

/** A structure, hidden until `stepNumber` is done (null: always shown). */
function structureItem(
  state: SchemeState | undefined,
  abbreviatedGroups: readonly CatalogueAbbreviatedGroup[],
  hiddenUntilStep: number | null,
  progress: MasterWeekProgress,
): MasterMapItem {
  const shown = hiddenUntilStep === null || progress.steps[hiddenUntilStep - 1]?.status === "done";
  return {
    itemKind: "structure",
    state: shown ? (state ?? null) : null,
    hiddenUntilStep: shown ? null : hiddenUntilStep,
    abbreviatedGroups,
    isTarget: false,
  };
}

function notDrawnItems(conditionLines: readonly string[] | undefined): MasterMapItem[] {
  return conditionLines === undefined ? [] : [{ itemKind: "notDrawn", conditionLines }];
}

function stepArrowItem(
  entry: CatalogueEntry | undefined,
  step: CatalogueMasterStep,
  [stepNumber, weekStart]: readonly [number, string],
  status: MasterStepStatus,
): MasterMapItem {
  const preparesReagent = step.preparesReagent === true;
  return {
    preparesReagent,
    reagentState: preparesReagent && status === "done" ? (step.productState ?? null) : null,
    reagentAbbreviatedGroups: entry?.abbreviatedGroups ?? [],
    itemKind: "step",
    stepNumber,
    status,
    conditionsLabel: entry?.conditionsLabel,
    reactionTitle: status === "done" ? (entry?.title ?? null) : null,
    stepHash: siteRouteHash({
      routeName: "master",
      masterPage: { pageName: "step", weekStart, stepNumber },
    }),
  };
}

/** A step's part of the map: its not-drawn arrows, start state, arrow and product. */
function stepItems(
  entry: CatalogueEntry | undefined,
  step: CatalogueMasterStep,
  stepNumber: number,
  weekStart: string,
  progress: MasterWeekProgress,
  previousStep: CatalogueMasterStep | undefined,
): MasterMapItem[] {
  const groups = entry?.abbreviatedGroups ?? [];
  const status = progress.steps[stepNumber - 1]?.status ?? "locked";
  const isFirst = stepNumber === 1;
  const start = structureItem(entry?.startState, groups, isFirst ? null : stepNumber - 1, progress);
  // The start is drawn again after not-drawn arrows, whichever step carries them.
  const followsNotDrawn =
    step.notDrawnBefore !== undefined || previousStep?.notDrawnAfter !== undefined;
  const arrow = stepArrowItem(entry, step, [stepNumber, weekStart], status);
  // A reagent step's start and product are not on the line: its product rides on its arrow.
  if (step.preparesReagent === true) {
    return [arrow];
  }
  return [
    ...notDrawnItems(step.notDrawnBefore),
    ...(isFirst || followsNotDrawn ? [start] : []),
    arrow,
    structureItem(step.productState, groups, stepNumber, progress),
    ...notDrawnItems(step.notDrawnAfter),
  ];
}

export function masterRouteMap(
  catalogue: Catalogue,
  challenge: CatalogueMasterChallenge,
  weekStart: string,
  progress: MasterWeekProgress,
): MasterMapItem[] {
  const items = challenge.steps.flatMap((step, position) =>
    stepItems(
      catalogue.reactions.find((candidate) => candidate.reactionSlug === step.reactionSlug),
      step,
      position + 1,
      weekStart,
      progress,
      challenge.steps[position - 1],
    ),
  );
  // The map starts at the first step's starting material: arrows before it are not drawn.
  const firstStructure = items.findIndex((item) => item.itemKind === "structure");
  const target: MasterMapItem[] =
    challenge.targetState === undefined
      ? []
      : [
          {
            itemKind: "structure",
            state: challenge.targetState,
            hiddenUntilStep: null,
            abbreviatedGroups: [],
            isTarget: true,
          },
        ];
  const route = items.slice(firstStructure);
  // A route that ends on its last product (no arrow after it): the target stands in that place,
  // so it is not left unconnected at the end of the map. It is known from the start: no spoiler.
  const endsOnProduct = route[route.length - 1]?.itemKind === "structure";
  return endsOnProduct && target.length > 0
    ? [...route.slice(0, -1), ...target]
    : [...route, ...target];
}

/** Where a cell of the map sits in its grid (1-based), and for an arrow which way it points. */
export type MasterMapCell =
  | {
      readonly cellKind: "structure";
      readonly item: MasterMapItem;
      readonly gridRow: number;
      readonly gridColumn: number;
    }
  | {
      readonly cellKind: "arrows";
      readonly arrows: readonly MasterMapItem[];
      readonly direction: "right" | "left" | "down";
      readonly gridRow: number;
      readonly gridColumn: number;
    };

/** Columns of structures for a map this many pixels wide: 3, 2 or 1. */
export function masterMapColumnCount(width: number): number {
  if (width >= 900) {
    return 3;
  }
  return width >= 560 ? 2 : 1;
}

/** Each structure with the arrows leading to it (the first structure has none). */
function structureGroups(items: readonly MasterMapItem[]): MasterMapItem[][] {
  const groups: MasterMapItem[][] = [];
  let current: MasterMapItem[] = [];
  for (const item of items) {
    current.push(item);
    if (item.itemKind === "structure") {
      groups.push(current);
      current = [];
    }
  }
  return groups;
}

/**
 * The map laid out as Synfacts draws a route (SPEC §1 "Master", owner 2026-12-05): structures in
 * `columnCount` columns, a snake of rows (left to right, then right to left), the arrows between
 * them in the gaps, and the arrow joining two rows pointing down under the row's last structure.
 * Grid rows alternate: structures (odd), down arrows (even); columns too: structures (odd),
 * across arrows (even).
 */
export function masterMapLayout(
  items: readonly MasterMapItem[],
  columnCount: number,
): MasterMapCell[] {
  const columnOf = (index: number): number => {
    const row = Math.floor(index / columnCount);
    const position = index % columnCount;
    return row % 2 === 0 ? position : columnCount - 1 - position;
  };
  return structureGroups(items).flatMap((group, index): MasterMapCell[] => {
    const row = Math.floor(index / columnCount);
    const column = columnOf(index);
    const structure = group[group.length - 1] as MasterMapItem;
    const cells: MasterMapCell[] = [];
    const arrows = group.slice(0, -1);
    if (index > 0 && arrows.length > 0) {
      const startsRow = index % columnCount === 0;
      const previousColumn = columnOf(index - 1);
      cells.push(
        startsRow
          ? {
              cellKind: "arrows",
              arrows,
              direction: "down",
              gridRow: 2 * row,
              gridColumn: 2 * column + 1,
            }
          : {
              cellKind: "arrows",
              arrows,
              direction: row % 2 === 0 ? "right" : "left",
              gridRow: 2 * row + 1,
              gridColumn: 2 * Math.min(column, previousColumn) + 2,
            },
      );
    }
    cells.push({
      cellKind: "structure",
      item: structure,
      gridRow: 2 * row + 1,
      gridColumn: 2 * column + 1,
    });
    return cells;
  });
}

export type MasterWeekView =
  | { readonly viewKind: "notStarted" }
  | { readonly viewKind: "noChallenge"; readonly weekStart: string }
  | {
      readonly viewKind: "challenge";
      readonly weekStart: string;
      readonly weekNumber: number;
      readonly isCurrent: boolean;
      readonly challenge: CatalogueMasterChallenge;
      readonly progress: MasterWeekProgress;
    };

/** The week page's content: a week after this one has not started (its challenge stays hidden). */
export function masterWeekView(
  catalogue: Catalogue,
  weekStart: string,
  currentWeekStart: string,
  runs: readonly RunRecord[],
): MasterWeekView {
  if (weekStart > currentWeekStart) {
    return { viewKind: "notStarted" };
  }
  const week = masterCalendarWeeks(catalogue, weekStart).at(-1);
  const challengeSlug = masterChallengeSlugForWeek(catalogue, weekStart);
  const challenge =
    challengeSlug === null ? null : catalogueMasterChallenge(catalogue, challengeSlug);
  if (week?.weekStart !== weekStart || challenge === null) {
    return { viewKind: "noChallenge", weekStart };
  }
  return {
    viewKind: "challenge",
    weekStart,
    weekNumber: week.weekNumber,
    isCurrent: weekStart === currentWeekStart,
    challenge,
    progress: masterWeekProgress(challenge, weekStart, runs),
  };
}

const MILLISECONDS_PER_MINUTE = 60_000;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

/** "4 days left", "1 day left", "5 h left": until the next Sunday 00:00 UTC. */
export function masterTimeLeftText(now: Date): string {
  const sunday = new Date(now);
  sunday.setUTCHours(0, 0, 0, 0);
  sunday.setUTCDate(sunday.getUTCDate() + 7 - sunday.getUTCDay());
  const minutes = Math.ceil((sunday.getTime() - now.getTime()) / MILLISECONDS_PER_MINUTE);
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const days = Math.floor(hours / HOURS_PER_DAY);
  if (days >= 1) {
    return `${String(days)} ${days === 1 ? "day" : "days"} left`;
  }
  return hours >= 1 ? `${String(hours)} h left` : `${String(minutes)} min left`;
}

export interface MasterArchiveCard {
  readonly weekStart: string;
  readonly weekNumber: number;
  readonly title: string;
  readonly stepCount: number;
  readonly progress: MasterWeekProgress;
}

/** Every week before this one that had a challenge, newest first. */
export function masterArchiveCards(
  catalogue: Catalogue,
  runs: readonly RunRecord[],
  currentWeekStart: string,
): MasterArchiveCard[] {
  return masterCalendarWeeks(catalogue, addWeeks(currentWeekStart, -1))
    .reverse()
    .flatMap((week) => {
      const challenge =
        week.challengeSlug === null
          ? null
          : catalogueMasterChallenge(catalogue, week.challengeSlug);
      return challenge === null
        ? []
        : [
            {
              weekStart: week.weekStart,
              weekNumber: week.weekNumber,
              title: challenge.title,
              stepCount: challenge.steps.length,
              progress: masterWeekProgress(challenge, week.weekStart, runs),
            },
          ];
    });
}
