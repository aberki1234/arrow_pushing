<script lang="ts">
  // One Master step played (SPEC §1 "Master"): the step's reaction by the daily's rules, its
  // name hidden until it is finished, saved with its masterStepRef. A step opens once the one
  // before is done; a done step can be played again, but its first run stays its score.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import { masterWeekStartOf } from "../../../core/catalogue/masterCalendar.js";
  import { reactionVersionRef } from "../../../core/catalogue/reactionVersionRefs.js";
  import { readProgress } from "../../learnerProgress/learnerProgress.js";
  import { masterStepRefOf } from "../../masterWeeks/masterWeeks.js";
  import type { StepSession } from "../../stepSession/stepSession.js";
  import { runDependencies } from "../io/runDependencies.js";
  import { browserStorage } from "../io/browserStorage.js";
  import { type LearnerRun, loadRun, runAfterStep } from "../model/learnerRun.js";
  import { masterWeekView } from "../model/masterView.js";
  import { siteRouteHash } from "../model/siteRoutes.js";
  import RunSummary from "../components/RunSummary.svelte";
  import StepPlay from "./StepPlay.svelte";

  const {
    catalogue,
    weekStart,
    stepNumber,
  }: { catalogue: Catalogue; weekStart: string; stepNumber: number } = $props();

  const view = $derived(
    masterWeekView(
      catalogue,
      weekStart,
      masterWeekStartOf(new Date()),
      readProgress(browserStorage).runs,
    ),
  );
  const step = $derived(view.viewKind === "challenge" ? view.progress.steps[stepNumber - 1] : null);
  const reactionSlug = $derived(
    view.viewKind === "challenge" ? view.challenge.steps[stepNumber - 1]?.reactionSlug : undefined,
  );
  const entry = $derived(
    catalogue.reactions.find((candidate) => candidate.reactionSlug === reactionSlug),
  );
  const stepCount = $derived(view.viewKind === "challenge" ? view.challenge.steps.length : 0);
  const weekHash = $derived(
    siteRouteHash({ routeName: "master", masterPage: { pageName: "week", weekStart } }),
  );
  const nextStepHash = $derived(
    siteRouteHash({
      routeName: "master",
      masterPage: { pageName: "step", weekStart, stepNumber: stepNumber + 1 },
    }),
  );
  const dependencies = $derived(runDependencies(catalogue));
  let run: LearnerRun | null = $state.raw(null);

  $effect(() => {
    run = null;
    if (entry === undefined || step === null || step === undefined || step.status === "locked") {
      return;
    }
    const setting = {
      runMode: "master",
      reactionVersionRef: reactionVersionRef(entry.reactionSlug, entry.latestReactionVersion),
      masterStepRef: masterStepRefOf(weekStart, stepNumber),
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
</script>

<p class="small muted mt">
  <a href={weekHash}>
    {view.viewKind === "challenge"
      ? `Week ${String(view.weekNumber)}: ${view.challenge.title}`
      : "Master"}
  </a>
  › step {stepNumber}{stepCount > 0 ? ` of ${String(stepCount)}` : ""}
</p>
{#if step === null || step === undefined || entry === undefined}
  <div class="card mt" role="alert">
    <h2>This step is not available</h2>
    <p class="muted">The week has no such step, or it has not started yet.</p>
    <a class="btn" href={weekHash}>Back to the map</a>
  </div>
{:else if step.status === "locked"}
  <div class="card mt" role="status">
    <h2>Step {stepNumber} is locked</h2>
    <p class="muted">The steps open one after another: finish step {stepNumber - 1} first.</p>
    <a class="btn" href={weekHash}>Back to the map</a>
  </div>
{:else if run === null}
  <p class="muted mt">Loading the step…</p>
{:else if run.runPhase === "loadFailed"}
  <div class="card mt" role="alert">
    <h2>This step could not be loaded</h2>
    <p class="muted">{run.loadError}</p>
    <a class="btn" href={weekHash}>Back to the map</a>
  </div>
{:else if run.runPhase === "finished"}
  <RunSummary
    reaction={run.reaction}
    stepResults={run.stepResults}
    daily={null}
    extras={run.extras}
  >
    {#snippet actions()}
      {#if stepNumber < stepCount}
        <a class="btn primary" href={nextStepHash}>Next: step {stepNumber + 1}</a>
      {:else}
        <span class="pill good">Week finished ✓</span>
      {/if}
      <a class="btn" href={weekHash}>Back to the map</a>
    {/snippet}
  </RunSummary>
{:else if run.runPhase === "playing"}
  <StepPlay
    session={run.session}
    {update}
    heading={`Route step ${String(stepNumber)} of ${String(stepCount)}`}
    subtitle={step.status === "done"
      ? "Played again: your first run stays your score."
      : "Mystery reaction: its name is revealed when you finish it."}
    shareHash={weekHash}
  />
{/if}
