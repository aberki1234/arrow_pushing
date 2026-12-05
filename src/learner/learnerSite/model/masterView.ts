/**
 * What Master's pages show (SPEC §1 "Master"): the route map, which week a page shows, the time
 * left and the Archive's cards. The rules of a learner's week are in learner/masterWeeks/.
 *
 * The route map (docs/schema-design.md §6.3): the first step's start state, then each step's
 * arrow and its product. "Not drawn" arrows (notDrawnBefore, notDrawnAfter) are dashed, with
 * their condition lines; after a step's notDrawnBefore comes its own start state. The target
 * ends the map when the challenge has one. No spoilers: a product appears once its step is
 * done, and a start state after "not drawn" arrows once the step before is done; a step's
 * reaction title appears once it is done.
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
  stepNumber: number,
  weekStart: string,
  status: MasterStepStatus,
): MasterMapItem {
  return {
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
): MasterMapItem[] {
  const groups = entry?.abbreviatedGroups ?? [];
  const status = progress.steps[stepNumber - 1]?.status ?? "locked";
  const isFirst = stepNumber === 1;
  const start = structureItem(entry?.startState, groups, isFirst ? null : stepNumber - 1, progress);
  return [
    ...notDrawnItems(step.notDrawnBefore),
    ...(isFirst || step.notDrawnBefore !== undefined ? [start] : []),
    stepArrowItem(entry, stepNumber, weekStart, status),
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
  return [...items.slice(firstStructure), ...target];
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
