<script lang="ts">
  // The weekly streak (SPEC §1 "Master", variant D's strip): the last 12 weeks, each with an
  // indicator, this week marked, and the syntheses finished listed beneath; the streak counts
  // weeks finished in their own week. A week with a challenge opens its route map.
  import type { MasterStripWeek } from "../../masterWeeks/masterWeeks.js";
  import { siteRouteHash } from "../model/siteRoutes.js";

  const { strip, streak }: { strip: readonly MasterStripWeek[]; streak: number } = $props();

  const WEEK_STATUS_TO_INDICATOR = {
    finishedInWeek: { glyph: "✓", name: "finished in its week" },
    finishedLater: { glyph: "✓", name: "finished later" },
    notFinished: { glyph: "–", name: "not finished" },
    noChallenge: { glyph: "·", name: "no challenge" },
  } as const;

  const finishedTitles = $derived([
    ...new Set(
      strip
        .filter((week) => week.status === "finishedInWeek" || week.status === "finishedLater")
        .map((week) => week.challengeTitle)
        .filter((title) => title !== null),
    ),
  ]);
</script>

<section class="card mt" aria-labelledby="master-streak-heading">
  <div class="row spread">
    <h2 id="master-streak-heading">Your weeks</h2>
    <span class="small">🔥 Weekly streak {streak}</span>
  </div>
  <ol class="master-strip">
    {#each strip as week (week.weekStart)}
      {@const indicator = WEEK_STATUS_TO_INDICATOR[week.status]}
      <li
        class={`master-week ${week.status}`}
        class:now={week.isCurrent}
        title={`Week ${String(week.weekNumber)}: ${indicator.name}`}
      >
        {#snippet tileText()}
          <b>{week.isCurrent && week.status === "notFinished" ? "●" : indicator.glyph}</b>
          <span>{week.isCurrent ? "now" : `wk ${String(week.weekNumber)}`}</span>
        {/snippet}
        {#if week.status === "noChallenge"}
          {@render tileText()}
        {:else}
          <a
            href={siteRouteHash({
              routeName: "master",
              masterPage: { pageName: "week", weekStart: week.weekStart },
            })}
          >
            {@render tileText()}
          </a>
        {/if}
      </li>
    {/each}
  </ol>
  <p class="small muted">
    A week counts for the streak when its challenge is finished before the next Sunday (00:00 UTC).
    Earlier weeks stay playable in the Archive.
  </p>
  {#if finishedTitles.length > 0}
    <p class="small"><b>Done:</b> {finishedTitles.join(" · ")}</p>
  {/if}
</section>
