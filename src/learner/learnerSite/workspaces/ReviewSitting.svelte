<script lang="ts">
  // One review sitting (SPEC §1 "Review"): today's plays in the chosen stack, one after another,
  // by the practice rules. After each play the finished view says what it tested and when it comes
  // back (model/reviewView.ts reviewPlayOutcome), and a slip or a fall puts a repeat into the
  // sitting (spacedReview/reviewSitting.ts playsAfterRun). The order lives only here: leaving
  // drops it, and what was not played stays due.
  import { type Catalogue, localDateText } from "../../../core/catalogue/catalogueReading.js";
  import { reactionVersionRef } from "../../../core/catalogue/reactionVersionRefs.js";
  import { readProgress } from "../../learnerProgress/learnerProgress.js";
  import {
    type ReviewPlay,
    type SittingInputs,
    type StackFilter,
    dueCountIn,
    playsAfterRun,
    sittingPlays,
  } from "../../spacedReview/reviewSitting.js";
  import { spacedReviewItems } from "../../spacedReview/spacingSchedule.js";
  import type { StepSession } from "../../stepSession/stepSession.js";
  import { browserStorage } from "../io/browserStorage.js";
  import { runDependencies } from "../io/runDependencies.js";
  import { type LearnerRun, loadRun, runAfterStep } from "../model/learnerRun.js";
  import { reviewPlayOutcome, scheduleInputsOf } from "../model/reviewView.js";
  import RunSummary from "../components/RunSummary.svelte";
  import StepPlay from "./StepPlay.svelte";

  const {
    catalogue,
    stackFilter,
    endSitting,
  }: { catalogue: Catalogue; stackFilter: StackFilter; endSitting: () => void } = $props();

  /** The sitting inputs for the progress as it is now. */
  function sittingInputsNow(): SittingInputs {
    const scheduleInputs = scheduleInputsOf(catalogue, readProgress(browserStorage).runs);
    return {
      scheduleInputs,
      items: spacedReviewItems(scheduleInputs),
      today: localDateText(new Date()),
      stackFilter,
    };
  }

  let plays: readonly ReviewPlay[] = $state.raw(sittingPlays(sittingInputsNow()));
  let playedCount = $state(0);
  let run: LearnerRun | null = $state.raw(null);
  const dependencies = $derived(runDependencies(catalogue));
  const currentPlay = $derived(plays[0]);

  $effect(() => {
    const play = currentPlay;
    run = null;
    const entry = catalogue.reactions.find(
      (candidate) => candidate.reactionSlug === play?.reactionSlug,
    );
    if (play === undefined || entry === undefined) {
      return;
    }
    const setting = {
      runMode: "spacedReview",
      reactionVersionRef: reactionVersionRef(entry.reactionSlug, entry.latestReactionVersion),
      retestedMistakeFamily: play.retestedMistakeFamily,
    } as const;
    void loadRun(setting, dependencies).then((loaded) => {
      run = loaded;
    });
  });

  function update(next: StepSession): void {
    if (run !== null) {
      run = runAfterStep(run, next, dependencies);
    }
  }

  /** The finished run as recorded in progress. */
  const recordedRun = $derived.by(() => {
    const finished = run;
    if (finished?.runPhase !== "finished") {
      return undefined;
    }
    return finished.progress.runs.find((candidate) => candidate.startedAt === finished.startedAt);
  });

  const outcome = $derived.by(() => {
    const finished = run;
    const play = currentPlay;
    const recorded = recordedRun;
    if (play === undefined || recorded === undefined || finished?.runPhase !== "finished") {
      return null;
    }
    return reviewPlayOutcome(
      play,
      recorded,
      scheduleInputsOf(catalogue, finished.progress.runs),
      catalogue.mistakeFamilies ?? [],
    );
  });

  function nextPlay(): void {
    if (recordedRun !== undefined) {
      plays = playsAfterRun(plays, recordedRun, sittingInputsNow());
      playedCount += 1;
    }
  }

  const moreDue = $derived(currentPlay === undefined ? dueCountIn(sittingInputsNow()) : 0);
</script>

<p class="small muted mt">
  <button class="linkish" type="button" onclick={endSitting}>Review</button> · {playedCount} played,
  {plays.length} to go
</p>

{#if currentPlay === undefined}
  <section class="card mt">
    <h2>Sitting done ✓</h2>
    <p class="muted">
      {moreDue > 0
        ? `${String(moreDue)} more are due today.`
        : "Nothing else is due today. What you got wrong comes back on its day."}
    </p>
    <div class="row">
      {#if moreDue > 0}
        <button
          class="btn primary"
          type="button"
          onclick={() => {
            plays = sittingPlays(sittingInputsNow());
          }}
        >
          Review {Math.min(moreDue, 10)} more
        </button>
      {/if}
      <button class="btn" type="button" onclick={endSitting}>Back to Review</button>
    </div>
  </section>
{:else if run === null}
  <p class="muted mt">Loading the reaction…</p>
{:else if run.runPhase === "loadFailed"}
  <div class="card mt" role="alert">
    <h2>This reaction could not be loaded</h2>
    <p class="muted">{run.loadError}</p>
    <button class="btn" type="button" onclick={endSitting}>Back to Review</button>
  </div>
{:else if run.runPhase === "finished"}
  {#if outcome !== null}
    <section class="card flat mt review-outcome" aria-label="What this review tested">
      {#if outcome.testedHeading !== null}
        <h2>{outcome.testedHeading}</h2>
        {#if outcome.rule !== null}<p>{outcome.rule}</p>{/if}
      {/if}
      <p><b>{outcome.verdict}</b></p>
      {#each outcome.alsoMadeLines as line (line)}
        <p class="small muted">{line}</p>
      {/each}
    </section>
  {/if}
  <RunSummary
    reaction={run.reaction}
    stepResults={run.stepResults}
    daily={null}
    extras={run.extras}
  >
    {#snippet actions()}
      <button class="btn primary" type="button" onclick={nextPlay}>
        {plays.length > 1 ? "Next reaction" : "Finish the sitting"}
      </button>
      <button class="btn" type="button" onclick={endSitting}>Back to Review</button>
    {/snippet}
  </RunSummary>
{:else if run.runPhase === "playing"}
  <StepPlay session={run.session} {update} heading={run.reaction.title} subtitle="Review" />
{/if}

<style>
  .linkish {
    all: unset;
    cursor: pointer;
    color: var(--accent);
    text-decoration: underline;
  }
  .review-outcome {
    border-left: 4px solid var(--accent);
  }
</style>
