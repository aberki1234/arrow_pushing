<script lang="ts">
  // The owner's Weekly return page (docs/SPEC.md §5, "Weekly return ping"): the weekly return
  // table, the cohort retention table, the new devices table (shared-link counter) and the
  // refusals line, built from the server's counters by
  // src/core/weeklyReturn/weeklyReturnTables.ts. A rate from under 20 devices is greyed.
  import {
    type CohortCell,
    type DeviceShare,
    type WeeklyReturnCountsAnswer,
    COHORT_WEEKS_SHOWN,
    MINIMUM_DEVICES_TO_QUOTE,
    cohortRetentionRows,
    deviceShareText,
    perDeviceText,
    refusalSummaryText,
    weeklyReturnRows,
  } from "../../../core/weeklyReturn/weeklyReturnTables.js";
  import type { ContributorClient } from "../model/contributorClientInterface.js";

  const { client }: { client: Pick<ContributorClient, "weeklyReturnCounts"> } = $props();

  const TOO_FEW_TITLE = "too few to quote";
  const smallCountNote =
    `Rates from under ${String(MINIMUM_DEVICES_TO_QUOTE)} devices ` +
    `are greyed (${TOO_FEW_TITLE}).`;
  const weeksSinceColumns = Array.from({ length: COHORT_WEEKS_SHOWN + 1 }, (_unused, i) => i);

  let counts = $state.raw<WeeklyReturnCountsAnswer | null>(null);
  let loadError = $state("");

  $effect(() => {
    client.weeklyReturnCounts().then(
      (loaded) => {
        counts = loaded;
      },
      (error: unknown) => {
        loadError = error instanceof Error ? error.message : String(error);
      },
    );
  });

  const returnRows = $derived(
    counts === null ? [] : weeklyReturnRows(counts.pingCounters, counts.currentIsoWeek),
  );
  const cohortRows = $derived(
    counts === null ? [] : cohortRetentionRows(counts.pingCounters, counts.currentIsoWeek),
  );

  function cellText(cohortCell: CohortCell): string {
    if (cohortCell.cohortCellKind === "notMeasured") {
      return "not measured";
    }
    if (cohortCell.cohortCellKind === "notYet") {
      return "";
    }
    return cohortCell.activeShare === null
      ? String(cohortCell.activeDevices)
      : deviceShareText(cohortCell.activeShare);
  }

  function shareOf(cohortCell: CohortCell): DeviceShare | null {
    return cohortCell.cohortCellKind === "measured" ? cohortCell.activeShare : null;
  }
</script>

{#snippet shareCell(
  share: DeviceShare | null,
  shownAs: (share: DeviceShare) => string,
  absent: string,
)}
  {#if share === null}
    <td class="muted">{absent}</td>
  {:else if share.tooFewToQuote}
    <td class="muted too-few" title={TOO_FEW_TITLE}>{shownAs(share)}</td>
  {:else}
    <td>{shownAs(share)}</td>
  {/if}
{/snippet}

<h2 class="mt2">Weekly return</h2>
<p class="small muted">
  Counts of devices, not people; private browsing and cleared storage look like new learners, so
  return is understated. {smallCountNote} Ranges are 95% intervals.
</p>
{#if loadError !== ""}
  <p class="small message bad" role="alert">{loadError}</p>
{:else if counts === null}
  <p class="small muted">Loading…</p>
{:else if returnRows.length === 0}
  <p class="small muted">No pings counted yet.</p>
{:else}
  <section class="card flat">
    <table class="users" aria-label="Weekly return">
      <thead>
        <tr>
          <th>Week</th><th>Active devices</th><th>Also active the week before</th><th>
            Return rate
          </th>
        </tr>
      </thead>
      <tbody>
        {#each returnRows as row (row.isoWeek)}
          <tr>
            <td>{row.isoWeek}</td>
            <td>{row.activeDevices}</td>
            <td>{row.returningDevices}</td>
            {@render shareCell(row.returnRate, deviceShareText, "not measured")}
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
  <section class="card flat mt">
    <table class="users" aria-label="Cohort retention">
      <thead>
        <tr>
          <th>First played</th><th>Devices</th>
          {#each weeksSinceColumns as weeksSince (weeksSince)}<th>+{weeksSince}</th>{/each}
        </tr>
      </thead>
      <tbody>
        {#each cohortRows as row (row.firstPlayedWeek)}
          <tr>
            <th scope="row">{row.firstPlayedWeek}</th>
            <td>{row.cohortDevices ?? "not measured"}</td>
            {#each row.weeksSinceToCell as cohortCell, weeksSince (weeksSince)}
              {#if shareOf(cohortCell)?.tooFewToQuote === true}
                <td class="muted too-few" title={TOO_FEW_TITLE}>{cellText(cohortCell)}</td>
              {:else}
                <td class:muted={cohortCell.cohortCellKind !== "measured"}>
                  {cellText(cohortCell)}
                </td>
              {/if}
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
  <section class="card flat mt">
    <p class="small muted">
      New devices: those in their first played week. Through a shared link: they opened a Share
      button link before their first check. The share of new leaves out devices whose site did not
      yet report it; per active device is new through a shared link ÷ all active devices.
    </p>
    <table class="users" aria-label="New devices">
      <thead>
        <tr>
          <th>Week</th><th>New devices</th><th>Through a shared link</th><th>Share of new</th><th>
            Per active device
          </th>
        </tr>
      </thead>
      <tbody>
        {#each returnRows as row (row.isoWeek)}
          <tr>
            <td>{row.isoWeek}</td>
            <td>{row.newDevices}</td>
            <td>{row.newThroughSharedLink}</td>
            {@render shareCell(row.sharedLinkShareOfNew, deviceShareText, "none reported")}
            {@render shareCell(row.newThroughSharedLinkPerActive, perDeviceText, "no devices")}
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
  <p class="small muted">{refusalSummaryText(counts.refusalCounters, counts.currentIsoWeek)}</p>
{/if}
