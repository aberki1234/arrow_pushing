<script lang="ts">
  // Master's Archive (SPEC §1 "Master", drawn as in variant B): every earlier week's challenge,
  // newest first, with each step's mark and the score; each opens its route map, still playable.
  // Finishing an old week here marks it done but does not mend the streak.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import { masterWeekStartOf } from "../../../core/catalogue/masterCalendar.js";
  import { readProgress } from "../../learnerProgress/learnerProgress.js";
  import { masterWeekDatesText } from "../../masterWeeks/masterWeeks.js";
  import { browserStorage } from "../io/browserStorage.js";
  import { masterArchiveCards } from "../model/masterView.js";
  import { siteRouteHash } from "../model/siteRoutes.js";

  const { catalogue }: { catalogue: Catalogue } = $props();

  const cards = $derived(
    masterArchiveCards(catalogue, readProgress(browserStorage).runs, masterWeekStartOf(new Date())),
  );
  const masterHash = siteRouteHash({ routeName: "master", masterPage: { pageName: "thisWeek" } });
</script>

<p class="small muted mt"><a href={masterHash}>Master</a> ›</p>
<h1>Archive</h1>
<p class="muted">Every earlier week stays playable. The score is your first run of each step.</p>
{#if cards.length === 0}
  <p class="card mt muted">No earlier weeks yet.</p>
{:else}
  <div class="grid master-archive">
    {#each cards as card (card.weekStart)}
      {@const started = card.progress.steps.some((step) => step.status === "done")}
      <article class="card">
        <div class="row">
          <span class="pill">Week {card.weekNumber}</span>
          <span class="small muted">{masterWeekDatesText(card.weekStart)}</span>
        </div>
        <h3>{card.title}</h3>
        <ol class="row master-archive-steps" aria-label="Steps">
          {#each card.progress.steps as step (step.stepNumber)}
            {@const done = step.status === "done"}
            <li
              class={`tile ${done ? "g" : "e"}`}
              aria-label={`Step ${String(step.stepNumber)}: ${done ? "done" : "not done"}`}
            >
              {step.status === "done" ? "✓" : "·"}
            </li>
          {/each}
        </ol>
        <div class="row spread">
          <span class="small muted">
            {started
              ? `${String(card.progress.points)} / ${String(card.progress.maximumPoints)}`
              : "Not tried"}
          </span>
          <a
            class="btn sm"
            href={siteRouteHash({
              routeName: "master",
              masterPage: { pageName: "week", weekStart: card.weekStart },
            })}
          >
            Open map
          </a>
        </div>
      </article>
    {/each}
  </div>
{/if}
