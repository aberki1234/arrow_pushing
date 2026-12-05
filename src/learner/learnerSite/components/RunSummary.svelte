<script lang="ts">
  // The finished view of a run, in both modes (decided 2026-11-25, item 7b): the reaction named,
  // one tile per step taken, step by step, the mechanism summary and the attribution. A daily
  // run adds its points, the streak and the time to the next puzzle (no share text or Copy since
  // item 11); Share copies a link only (SPEC §5, "Share button"). The device's first finished
  // run adds the line saying where progress is kept, and brings a closed app-browser bar back
  // (SPEC §5, "Keeping progress").
  import { type Snippet, onMount } from "svelte";
  import { timeUntilNextPuzzleText } from "../../dailyPuzzle/dailyPuzzle.js";
  import type { SessionReaction } from "../../stepSession/sessionReaction.js";
  import { maximumPoints, totalPoints } from "../../stepSession/stepScoring.js";
  import type { StepResult } from "../../stepSession/stepSession.js";
  import ResultTiles from "./ResultTiles.svelte";
  import ShareButton from "./ShareButton.svelte";
  import {
    type FinishedViewExtras,
    attributionText,
    summarySteps,
  } from "../model/runSummaryView.js";
  import { siteRouteHash } from "../model/siteRoutes.js";
  import { shareHashOf } from "../model/shareLink.js";
  import { FIRST_FINISHED_VIEW_EVENT, PROGRESS_LINE_TEXT } from "../model/keepingProgressView.js";

  const {
    reaction,
    stepResults,
    daily,
    extras,
    actions,
  }: {
    reaction: SessionReaction;
    stepResults: readonly StepResult[];
    daily: { puzzleNumber: number; streak: number } | null;
    /** From the learner's history (item 7c); null when not worked out. */
    extras: FinishedViewExtras | null;
    actions: Snippet;
  } = $props();

  const steps = $derived(summarySteps(reaction, stepResults));
  // A finished daily still shares the daily: the friend gets today's puzzle unspoilt.
  const shareHash = $derived(
    shareHashOf({
      isDaily: daily !== null,
      reactionSlug: reaction.reactionSlug,
      reactionVersion: reaction.reactionVersion,
    }),
  );
  const modeLabel = $derived(
    daily === null ? "Practice" : `Daily puzzle #${String(daily.puzzleNumber)}`,
  );
  onMount(() => {
    if (extras?.isFirstFinishedRun === true) {
      window.dispatchEvent(new Event(FIRST_FINISHED_VIEW_EVENT));
    }
  });
  const pointsText = $derived(
    `${String(totalPoints(stepResults))} / ${String(maximumPoints(stepResults))} points`,
  );
</script>

<section class="card mt" aria-labelledby="summary-heading">
  <div class="small muted">
    {modeLabel} · Mechanism complete
  </div>
  <h1 id="summary-heading" style="margin-top:4px">{reaction.title}</h1>
  <p class="muted">
    {reaction.subtitle}{reaction.conditionsLabel ? ` · ${reaction.conditionsLabel}` : ""}
  </p>
  <ResultTiles {stepResults} />
  {#if daily !== null}
    <p class="mt">
      {pointsText} · 🔥 {daily.streak}-day streak · next puzzle in {timeUntilNextPuzzleText(
        new Date(),
      )}
    </p>
  {/if}
  {#if extras !== null}
    <p class="small muted mt">
      Mastery {extras.masteryBefore === null
        ? ""
        : `${String(extras.masteryBefore)}% → `}{extras.masteryAfter}%
    </p>
  {/if}
  {#if extras?.isFirstFinishedRun === true}
    <p class="small mt">{PROGRESS_LINE_TEXT}</p>
  {/if}
  {#if extras?.offersHowToTap === true}
    <p class="small muted">
      <a href={siteRouteHash({ routeName: "startTutorial" })}>New here? How to tap</a>
    </p>
  {/if}
  <div class="row mt">{@render actions()}<ShareButton {shareHash} /></div>
</section>

{#if extras !== null && (extras.watchOutRows.length > 0 || extras.relatedCards.length > 0)}
  <div class="grid g2 mt">
    {#if extras.watchOutRows.length > 0}
      <section class="card flat" aria-labelledby="watch-heading">
        <h2 id="watch-heading">Watch out for</h2>
        <ul>
          {#each extras.watchOutRows as row (row.groupKey)}
            <li>
              <b>{row.heading}</b> ({row.count}×){#if row.message}: {row.message}{/if}
            </li>
          {/each}
        </ul>
        <p class="small muted">
          From your history with this reaction; see <a href="#/progress">Progress</a>.
        </p>
      </section>
    {/if}
    {#if extras.relatedCards.length > 0}
      <section class="card flat" aria-labelledby="related-heading">
        <h2 id="related-heading">More {reaction.reactionClasses[0] ?? ""} reactions</h2>
        <ul>
          {#each extras.relatedCards as card (card.reactionSlug)}
            <li>
              <a
                href={siteRouteHash({
                  routeName: "play",
                  reactionVersionRef: card.reactionVersionRef,
                })}
              >
                {card.title}
              </a>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
  </div>
{/if}

<section class="card flat mt" aria-labelledby="steps-heading">
  <h2 id="steps-heading">Step by step</h2>
  <ol class="summary-steps">
    {#each steps as step (step.stepNumber)}
      <li>
        <div class="row spread">
          <b>Step {step.stepNumber}. {step.prompt}</b>
          <span class="small muted">{step.outcomeText}</span>
        </div>
        <div class="small">Arrows: {step.arrowTexts.join(" · ")}</div>
        {#if step.explanation}
          <p class="small muted" style="margin:4px 0 0">{step.explanation}</p>
        {/if}
      </li>
    {/each}
  </ol>
  <h2 class="mt">The mechanism</h2>
  <p>{reaction.mechanismSummary}</p>
  <p class="small muted">
    {attributionText(reaction)}{reaction.references.length > 0
      ? ` · ${reaction.references.join("; ")}`
      : ""}
  </p>
</section>
