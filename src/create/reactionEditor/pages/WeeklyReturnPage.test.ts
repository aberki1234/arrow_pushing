// @vitest-environment jsdom
/**
 * Component tests for the owner's Weekly return page (docs/SPEC.md §5): the two tables, the
 * greyed rates under 20 devices, "not measured" cells and the refusals line. The numbers are
 * worked in src/core/weeklyReturn/weeklyReturnTables.test.ts; here only what is shown.
 */
import { render, screen, within } from "@testing-library/svelte";
import { expect, test } from "vitest";
import type { WeeklyReturnCountsAnswer } from "../../../core/weeklyReturn/weeklyReturnTables.js";
import WeeklyReturnPage from "./WeeklyReturnPage.svelte";

/** Launch in 2026-W50 with 30 devices (20 of the W48 cohort); in W51, 25, of which 24 return. */
const COUNTS: WeeklyReturnCountsAnswer = {
  pingCounters: [
    {
      isoWeek: "2026-W50",
      firstPlayedWeek: "2026-W50",
      playedInPreviousWeek: false,
      pingCount: 10,
    },
    { isoWeek: "2026-W50", firstPlayedWeek: "2026-W48", playedInPreviousWeek: true, pingCount: 20 },
    { isoWeek: "2026-W51", firstPlayedWeek: "2026-W50", playedInPreviousWeek: true, pingCount: 8 },
    { isoWeek: "2026-W51", firstPlayedWeek: "2026-W48", playedInPreviousWeek: true, pingCount: 16 },
    { isoWeek: "2026-W51", firstPlayedWeek: "2026-W51", playedInPreviousWeek: false, pingCount: 1 },
  ],
  refusalCounters: [{ isoWeek: "2026-W51", refusalKind: "impossible", refusalCount: 2 }],
  currentIsoWeek: "2026-W51",
};

function renderedWith(counts: WeeklyReturnCountsAnswer): void {
  render(WeeklyReturnPage, {
    props: { client: { weeklyReturnCounts: () => Promise.resolve(counts) } },
  });
}

test("the weekly return table: a row per week, newest first, with rate and interval", async () => {
  renderedWith(COUNTS);
  const table = await screen.findByRole("table", { name: "Weekly return" });
  const rows = within(table).getAllByRole("row").slice(1);
  const weekTexts = rows.map((row) => row.querySelector("td")?.textContent);
  expect(weekTexts).toEqual(["2026-W51", "2026-W50"]);
  // 24 of last week's 30: 80%, quotable (30 ≥ 20 devices).
  expect(rows[0]?.textContent).toContain("80%");
  expect(rows[0]?.querySelector(".too-few")).toBeNull();
  expect(rows[1]?.textContent).toContain("not measured");
});

test("the cohort table greys shares from under 20 devices and marks unmeasured weeks", async () => {
  renderedWith(COUNTS);
  const table = await screen.findByRole("table", { name: "Cohort retention" });
  const cohort50 = within(table).getByRole("row", { name: /2026-W50/ });
  expect(cohort50.textContent).toContain("80%");
  expect(within(cohort50).getAllByTitle("too few to quote").length).toBeGreaterThan(0);
  const cohort48 = within(table).getByRole("row", { name: /2026-W48/ });
  expect(cohort48.textContent).toContain("not measured");
});

test("the refusals line sits under the tables", async () => {
  renderedWith(COUNTS);
  expect(
    await screen.findByText("Refused pings: 2 impossible, 0 rate-limited (this week: 2, 0)."),
  ).toBeTruthy();
});

test("before any ping is counted the page says so", async () => {
  renderedWith({ pingCounters: [], refusalCounters: [], currentIsoWeek: "2026-W49" });
  expect(await screen.findByText(/No pings counted yet/)).toBeTruthy();
});

test("a failed load shows why", async () => {
  render(WeeklyReturnPage, {
    props: { client: { weeklyReturnCounts: () => Promise.reject(new Error("403 forbidden")) } },
  });
  expect(await screen.findByText(/403 forbidden/)).toBeTruthy();
});
