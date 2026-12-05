<script lang="ts">
  // A Master week (SPEC §1 "Master", variant B): the week and time left, the challenge's title and
  // goal, the route map, Your run (each step's tiles, its name once done), Share and the debrief
  // once every step is done, and the weekly streak. `weekStart` null: this week. A week after
  // this one has not started; one with no challenge says so.
  import {
    type Catalogue,
    debriefFigureFilePath,
  } from "../../../core/catalogue/catalogueReading.js";
  import { addWeeks, masterWeekStartOf } from "../../../core/catalogue/masterCalendar.js";
  import { readProgress } from "../../learnerProgress/learnerProgress.js";
  import {
    masterStreak,
    masterStrip,
    masterWeekDatesText,
    masterWeekOpeningText,
  } from "../../masterWeeks/masterWeeks.js";
  import { browserStorage } from "../io/browserStorage.js";
  import {
    masterArchiveCards,
    masterRouteMap,
    masterTimeLeftText,
    masterWeekView,
  } from "../model/masterView.js";
  import { siteRouteHash } from "../model/siteRoutes.js";
  import ConceptCard from "../components/ConceptCard.svelte";
  import MasterRouteMap from "../components/MasterRouteMap.svelte";
  import MasterStrip from "../components/MasterStrip.svelte";
  import ResultTiles from "../components/ResultTiles.svelte";
  import ShareButton from "../components/ShareButton.svelte";

  const { catalogue, weekStart = null }: { catalogue: Catalogue; weekStart?: string | null } =
    $props();

  const now = new Date();
  const currentWeekStart = masterWeekStartOf(now);
  const shownWeekStart = $derived(weekStart ?? currentWeekStart);
  const runs = readProgress(browserStorage).runs;
  const view = $derived(masterWeekView(catalogue, shownWeekStart, currentWeekStart, runs));
  const archiveHash = siteRouteHash({ routeName: "master", masterPage: { pageName: "archive" } });
  const earlierWeekCount = $derived(masterArchiveCards(catalogue, runs, currentWeekStart).length);
  const nextOpeningText = masterWeekOpeningText(addWeeks(currentWeekStart, 1));

  function stepNameOf(reactionSlug: string): string {
    return catalogue.reactions.find((entry) => entry.reactionSlug === reactionSlug)?.title ?? "";
  }
</script>

<!-- The Archive as a button, so that learners see there is one (owner, 2026-12-05). -->
{#snippet archiveButton()}
  {#if earlierWeekCount > 0}
    <a class="btn sm" href={archiveHash}>
      <span aria-hidden="true">📚</span>
      Archive · {earlierWeekCount}
      {earlierWeekCount === 1 ? "earlier week" : "earlier weeks"}
    </a>
  {/if}
{/snippet}

{#if view.viewKind === "challenge"}
  {@const { challenge, progress } = view}
  <div class="row spread mt">
    <div class="row">
      <span class="pill new">Week {view.weekNumber}</span>
      <span class="small muted">{masterWeekDatesText(view.weekStart)}</span>
    </div>
    <div class="row">
      {#if view.isCurrent}<span class="small muted">{masterTimeLeftText(now)}</span>{/if}
      {@render archiveButton()}
    </div>
  </div>
  <h1 style="margin-top:8px">{challenge.title}</h1>
  <p class="muted">{challenge.goal}</p>
  <MasterRouteMap items={masterRouteMap(catalogue, challenge, view.weekStart, progress)} />
  <p class="tiny muted">
    Scroll the map sideways on a phone. The steps open one after another; when a step is done, its
    name and product appear on the map.
  </p>

  <section class="card mt" aria-labelledby="your-run-heading">
    <div class="row spread">
      <h2 id="your-run-heading">Your run</h2>
      <b>{progress.points} / {progress.maximumPoints}</b>
    </div>
    {#each progress.steps as step, position (step.stepNumber)}
      <div class="row spread master-run-row">
        <span class="small">
          <b>Step {step.stepNumber}</b> ·
          {#if step.status === "done"}
            {stepNameOf(challenge.steps[position]?.reactionSlug ?? "")}
          {:else if step.status === "open"}
            <span class="muted">named when done</span>
          {:else}
            <span class="muted">opens after step {step.stepNumber - 1}</span>
          {/if}
        </span>
        {#if step.run !== null}<ResultTiles stepResults={step.run.stepResults} small />{/if}
      </div>
    {/each}
    {#if progress.finished}
      <div class="row mt">
        <ShareButton
          shareHash={siteRouteHash({
            routeName: "master",
            masterPage: { pageName: "week", weekStart: view.weekStart },
          })}
        />
        {#if view.isCurrent}
          <span class="small muted">The next challenge opens on {nextOpeningText}.</span>
        {/if}
      </div>
    {/if}
  </section>

  {#if progress.finished}
    <ConceptCard
      conceptCard={challenge.debrief}
      figureSitePaths={(challenge.debriefFigurePaths ?? []).map((figurePath) =>
        debriefFigureFilePath(challenge.challengeSlug, figurePath),
      )}
      open={true}
      summaryLabel="Debrief"
    />
  {:else}
    <section class="card flat mt">
      <h3>Debrief</h3>
      <p class="small muted">Unlocks when every step is done.</p>
    </section>
  {/if}
{:else}
  <section class="card mt" role="status">
    <h1>{view.viewKind === "notStarted" ? "This week has not started yet" : "No challenge"}</h1>
    <p class="muted">
      {view.viewKind === "notStarted"
        ? "Its challenge opens on its Sunday (00:00 UTC)."
        : `There is no Master challenge for the week of ${masterWeekDatesText(view.weekStart)}.`}
    </p>
    {@render archiveButton()}
  </section>
{/if}
<MasterStrip
  strip={masterStrip(catalogue, runs, currentWeekStart)}
  streak={masterStreak(catalogue, runs, currentWeekStart)}
/>
