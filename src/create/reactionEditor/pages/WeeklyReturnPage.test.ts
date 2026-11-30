// @vitest-environment jsdom
/**
 * Component tests for the owner's Weekly return page (docs/SPEC.md §5): the two tables, the
 * greyed rates under 20 devices, "not measured" cells and the refusals line. The numbers are
 * worked in src/core/weeklyReturn/weeklyReturnTables.test.ts; here only what is shown.
 */
import { render, screen, within } from "@testing-library/svelte";
import { expect, test } from "vitest";
import type { DeviceArrival } from "../../../core/weeklyReturn/weeklyReturnPing.js";
import type {
  WeeklyReturnCountsAnswer,
  WeeklyReturnPingCounter,
} from "../../../core/weeklyReturn/weeklyReturnTables.js";
import WeeklyReturnPage from "./WeeklyReturnPage.svelte";

/**
 * Launch in 2026-W50 with 30 devices (20 of the W48 cohort; 10 new, 3 through a shared link); in
 * W51, 25, of which 24 return, and 1 new from an older site that does not report its arrival.
 */
const COUNTS: WeeklyReturnCountsAnswer = {
  pingCounters: [
    counter("2026-W50", "2026-W50", false, 7, "other"),
    counter("2026-W50", "2026-W50", false, 3, "shared_link"),
    counter("2026-W50", "2026-W48", true, 20, "other"),
    counter("2026-W51", "2026-W50", true, 8, "other"),
    counter("2026-W51", "2026-W48", true, 16, "other"),
    counter("2026-W51", "2026-W51", false, 1, "not_reported"),
  ],
  refusalCounters: [{ isoWeek: "2026-W51", refusalKind: "impossible", refusalCount: 2 }],
  currentIsoWeek: "2026-W51",
};

function counter(
  isoWeek: string,
  firstPlayedWeek: string,
  playedInPreviousWeek: boolean,
  pingCount: number,
  arrival: DeviceArrival,
): WeeklyReturnPingCounter {
  return { isoWeek, firstPlayedWeek, playedInPreviousWeek, pingCount, arrival };
}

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

test("the new devices table: through a shared link, as a share of new and per active", async () => {
  renderedWith(COUNTS);
  const table = await screen.findByRole("table", { name: "New devices" });
  const [week51, week50] = within(table).getAllByRole("row").slice(1);
  const cellsOf = (row: HTMLElement | undefined): (string | null)[] =>
    [...(row?.querySelectorAll("td") ?? [])].map((cell) => cell.textContent.trim());
  // 3 of the 10 new devices, greyed (10 < 20); 3 per 30 active devices, quotable.
  expect(cellsOf(week50).slice(0, 3)).toEqual(["2026-W50", "10", "3"]);
  expect(cellsOf(week50)[3]).toMatch(/^30% /);
  expect(within(week50 as HTMLElement).getByTitle("too few to quote").textContent).toMatch(/30%/);
  expect(cellsOf(week50)[4]).toMatch(/^0\.10 \(/);
  // The one new device in W51 did not report how it arrived.
  expect(cellsOf(week51).slice(0, 4)).toEqual(["2026-W51", "1", "0", "none reported"]);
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
