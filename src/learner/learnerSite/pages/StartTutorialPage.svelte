<script lang="ts">
  // Start here's tutorial (SPEC §5, "Start here"; pipeline item 1): an ordinary practice run of
  // the reaction content/startHere.json names, on the real step screen with the guidance of
  // learner/startHere/tutorialGuidance.ts laid over it. Opening it sets startHereShown, so it never
  // opens by itself again. After Check the finished view leads to the level choice; a large Skip
  // tutorial button goes straight to Home.
  import { onMount } from "svelte";
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import { reactionVersionRef } from "../../../core/catalogue/reactionVersionRefs.js";
  import { withStartHereShown } from "../../learnerProgress/learnerProgress.js";
  import type { TappedPlace } from "../../stepSession/arrowPicking.js";
  import type { StepSession } from "../../stepSession/stepSession.js";
  import {
    LATE_RING_MILLISECONDS,
    ringLate,
    tapInTutorial,
    tutorialCoach,
    tutorialStage,
  } from "../../startHere/tutorialGuidance.js";
  import RunSummary from "../components/RunSummary.svelte";
  import { changeStoredProgress } from "../io/deckSaving.js";
  import { runDependencies } from "../io/runDependencies.js";
  import { type LearnerRun, loadRun, runAfterStep } from "../model/learnerRun.js";
  import { siteRouteHash } from "../model/siteRoutes.js";
  import StepPlay from "../workspaces/StepPlay.svelte";

  const { catalogue }: { catalogue: Catalogue } = $props();

  const tutorialSlug = $derived(catalogue.startHere?.tutorialReactionSlug ?? null);
  const entry = $derived(
    catalogue.reactions.find((candidate) => candidate.reactionSlug === tutorialSlug),
  );
  const dependencies = $derived(runDependencies(catalogue));
  let run = $state.raw<LearnerRun | null>(null);
  // The guidance's own state; its session is always the run's.
  let refusalMessage: string | null = $state(null);
  let ownArrowRinged = $state(false);

  const guidance = $derived(
    run?.runPhase === "playing" ? { session: run.session, refusalMessage, ownArrowRinged } : null,
  );
  const coach = $derived(guidance === null ? null : tutorialCoach(guidance));
  const stage = $derived(guidance === null ? null : tutorialStage(guidance));
  const LEVEL_HASH = siteRouteHash({ routeName: "startLevel" });

  onMount(() => {
    changeStoredProgress((progress) =>
      progress.startHereShown === true ? progress : withStartHereShown(progress),
    );
  });

  $effect(() => {
    if (entry === undefined) {
      return;
    }
    const setting = {
      runMode: "practice",
      reactionVersionRef: reactionVersionRef(entry.reactionSlug, entry.latestReactionVersion),
      inProblemSet: false,
    } as const;
    void loadRun(setting, dependencies).then((loaded) => {
      run = loaded;
    });
  });

  // The learner's own arrow: rung after LATE_RING_MILLISECONDS without an accepted tap.
  // Every change of the guidance (a tap, an undo) starts the wait again.
  $effect(() => {
    const waiting = guidance;
    if (waiting === null || (stage !== "ownSource" && stage !== "ownDestination")) {
      return;
    }
    const timer = setTimeout(() => {
      ownArrowRinged = ringLate(waiting).ownArrowRinged;
    }, LATE_RING_MILLISECONDS);
    return () => {
      clearTimeout(timer);
    };
  });

  function tap(session: StepSession, tapped: TappedPlace): StepSession {
    const after = tapInTutorial({ session, refusalMessage, ownArrowRinged }, tapped);
    refusalMessage = after.refusalMessage;
    ownArrowRinged = after.ownArrowRinged;
    return after.session;
  }

  function update(next: StepSession): void {
    if (run === null) {
      return;
    }
    if (run.runPhase === "playing" && next !== run.session) {
      refusalMessage = null;
    }
    run = runAfterStep(run, next, dependencies);
  }
</script>

<p class="mt"><span class="pill new">Tutorial</span> How to draw an arrow</p>
{#if entry === undefined}
  <div class="card mt" role="alert">
    <h2>The tutorial could not be found</h2>
    <a class="btn" href="#/">Go to the site</a>
  </div>
{:else if run === null}
  <p class="muted mt">Loading the tutorial…</p>
{:else if run.runPhase === "loadFailed"}
  <div class="card mt" role="alert">
    <h2>The tutorial could not be loaded</h2>
    <p class="muted">{run.loadError}</p>
    <a class="btn" href="#/">Go to the site</a>
  </div>
{:else if run.runPhase === "finished"}
  <RunSummary
    reaction={run.reaction}
    stepResults={run.stepResults}
    daily={null}
    extras={run.extras}
  >
    {#snippet actions()}
      <a class="btn primary" href={LEVEL_HASH}>Next: where are you with organic chemistry? →</a>
      <a class="btn" href="#/">Go to the site</a>
    {/snippet}
  </RunSummary>
{:else if run.runPhase === "playing"}
  <StepPlay
    session={run.session}
    {update}
    {tap}
    {coach}
    heading={run.reaction.title}
    subtitle={run.reaction.subtitle}
  />
  <a class="btn big-skip mt" href="#/">Skip tutorial: go to the site</a>
{/if}
