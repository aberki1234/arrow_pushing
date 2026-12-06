<script lang="ts">
  // The step screen (items 7a, 7b): header, step tiles, the molecule canvas and the controls, in
  // practice or daily mode. All decisions live in stepSession/ and stepScreenView.ts; this only
  // wires them. The parent shows the finished view once the session is complete.
  import { fade } from "svelte/transition";
  import { drawCurvedArrow } from "../../../drawing/moleculeDrawing/state/curvedArrowGeometry.js";
  import type { PickTarget } from "../../../drawing/moleculeDrawing/state/stateDrawing.js";
  import {
    DAILY_ATTEMPTS_PER_STEP,
    type StepSession,
    cancelPick,
    ghostArrows,
    hasLimitedAttempts,
    revealedArrows,
    revealsReactionClass,
    setRacemicMixtureAnswer,
    tapPlace,
  } from "../../stepSession/stepSession.js";
  import { stereoQuestionDrawing, tapQuestionTarget } from "../model/stereoQuestionView.js";
  import ArrowControls from "../components/ArrowControls.svelte";
  import FeedbackPanel from "../components/FeedbackPanel.svelte";
  import MoleculeCanvas from "../components/MoleculeCanvas.svelte";
  import ShareButton from "../components/ShareButton.svelte";
  import StepActionBar from "../components/StepActionBar.svelte";
  import StepScheme from "../components/StepScheme.svelte";
  import StepTiles from "../components/StepTiles.svelte";
  import {
    arrowTurnOf,
    canvasInstruction,
    destinationsOf,
    drawingScaleOf,
    feedbackPanelText,
    reactionContextOf,
    ringedTargetsOf,
    stateDrawingOf,
    tappedPlaceOf,
  } from "../model/stepScreenView.js";
  import { shareHashOf } from "../model/shareLink.js";
  import type { TappedPlace } from "../../stepSession/arrowPicking.js";
  import type { TutorialCoach } from "../../startHere/tutorialGuidance.js";
  import { learnerReportSender, openFeedbackForm } from "../io/feedbackFormOpening.js";

  const {
    session,
    update,
    heading,
    subtitle,
    tap = tapPlace,
    coach = null,
    shareHash: givenShareHash = null,
  }: {
    session: StepSession;
    update: (next: StepSession) => void;
    /** The reaction's title, or "Daily puzzle #N" while a daily puzzle hides it. */
    heading: string;
    subtitle: string;
    /** What a tap does: tapPlace, or Start here's guidance (which may refuse it). */
    tap?: (session: StepSession, tapped: TappedPlace) => StepSession;
    /** Start here's coach: its line, its rings and the Check pulse (null: none). */
    coach?: TutorialCoach | null;
    /** What Share copies in place of the reaction: a Master step shares its week (null: none). */
    shareHash?: string | null;
  } = $props();

  // The cross-fade between states (decided 2026-11-25), off under prefers-reduced-motion.
  const FADE_MILLISECONDS = 250;
  const fadeMilliseconds = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? 0
    : FADE_MILLISECONDS;

  const reaction = $derived(session.reaction);
  const shareHash = $derived(
    givenShareHash ??
      shareHashOf({
        isDaily: session.mode === "daily",
        reactionSlug: reaction.reactionSlug,
        reactionVersion: reaction.reactionVersion,
      }),
  );
  const scale = $derived(drawingScaleOf(reaction));
  // Derived from the reaction and the state id only: a tap makes a new session but keeps both, so
  // the drawing (and the canvas) is not rebuilt while arrows are drawn (issue #1).
  const currentStateId = $derived(session.currentStateId);
  const stateDrawing = $derived(stateDrawingOf(reaction, currentStateId, scale));
  // Stereo question (docs/stereo-question.md): after correct arrows the product is drawn with
  // its question centres as targets; once answered right it stays; a miss shows the right answer.
  const question = $derived(session.currentStep?.stereoQuestion ?? null);
  const showsProduct = $derived(
    question !== null &&
      (session.phase === "stereoQuestion" || session.lastStereoAssessment !== null),
  );
  // The learner's drawing while the question is open; afterwards the product's own (a racemic
  // answer draws no wedges of its own).
  const stereo = $derived(
    session.phase === "stereoQuestion" ? stereoQuestionDrawing(session, scale) : null,
  );
  const drawing = $derived(
    stereo?.drawing ??
      (showsProduct && session.currentStep !== null
        ? stateDrawingOf(reaction, session.currentStep.toStateId, scale)
        : stateDrawing),
  );
  // The first tap draws a wedge or a dash (a C=C cis or trans) at random, so it gives nothing away.
  const firstTap = {
    relation: Math.random() < 0.5 ? "cis" : "trans",
    wedgeStyle: Math.random() < 0.5 ? "wedge" : "dash",
  } as const;
  const allSet = $derived(stereo !== null && stereo.targets.every((target) => target.isSet));
  const canCheckProduct = $derived(allSet || session.racemicMixtureAnswer);

  function tapQuestion(targetId: string): void {
    update(tapQuestionTarget(session, targetId, firstTap));
  }
  const arrowClass = $derived(session.phase === "stepCorrect" ? "good" : "");
  // Every arrow on the canvas turns the step's way, so arrows never move as more are drawn.
  const arrowTurn = $derived(arrowTurnOf(session, drawing));
  const drawnArrows = $derived(
    showsProduct
      ? []
      : [
          ...[...ghostArrows(session), ...revealedArrows(session)].map((curvedArrow) => ({
            drawn: drawCurvedArrow(drawing, curvedArrow, arrowTurn),
            arrowClass: "ghost",
          })),
          ...(session.phase === "stepMissed" ? [] : session.drawnArrows).map((curvedArrow) => ({
            drawn: drawCurvedArrow(drawing, curvedArrow, arrowTurn),
            arrowClass,
          })),
        ],
  );
  const destinations = $derived(destinationsOf(session, drawing));
  const ringedTargets = $derived(
    coach === null
      ? []
      : ringedTargetsOf(
          stateDrawing,
          coach.ringedPlaces,
          // The ring goes on the lone pair the arrow is drawn from.
          coach.ringedLonePairArrow === null
            ? null
            : drawCurvedArrow(stateDrawing, coach.ringedLonePairArrow, arrowTurn).start,
        ),
  );
  // Only practice tags a radical reaction; daily and checkpoint leave radical or polar to the
  // learner (revealsReactionClass).
  const radical = $derived(
    revealsReactionClass(session.mode) && reaction.reactionClasses.includes("radical"),
  );
  let pendingTargetId: string | null = $state(null);

  function pickTarget(target: PickTarget): void {
    const next = tap(session, tappedPlaceOf(target));
    if (next.pendingSource === null) {
      pendingTargetId = null;
    } else if (session.pendingSource === null) {
      pendingTargetId = target.pickTargetId;
    }
    update(next);
  }

  function cancel(): void {
    pendingTargetId = null;
    update(cancelPick(session));
  }

  function onWindowKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      cancel();
    }
  }
</script>

<svelte:window onkeydown={onWindowKey} />

<div class="row spread mt">
  <div>
    <div class="row">
      {#if session.mode === "daily"}
        <span class="pill new">Daily puzzle</span>
      {:else if session.mode === "checkpoint" || session.mode === "master"}
        <span class="pill warn">{session.mode === "master" ? "Master" : "Checkpoint"}</span>
      {:else}
        <span class="pill">{session.mode === "spacedReview" ? "Review" : "Practice"}</span>
        {#each reaction.reactionClasses as reactionClass (reactionClass)}
          <span class="pill" class:rad={reactionClass === "radical"}>{reactionClass}</span>
        {/each}
      {/if}
    </div>
    <h1 style="margin-top:6px">{heading}</h1>
    <div class="muted">{subtitle}</div>
  </div>
  <a class="btn sm" href="#/practice">All reactions</a>
</div>
<div class="row spread mt">
  <StepTiles {session} />
</div>
<!-- Item 6: the reaction with its conditions, above the canvas; Start here's tutorial keeps its
     agreed screen without it. -->
{#if coach === null}
  {#key reaction}
    <div class="mt"><StepScheme {reaction} /></div>
  {/key}
{/if}

{#if coach?.coachText}
  <div class="coach mt" class:oops={coach.isRefusal} role="status" aria-live="polite">
    {coach.coachText}
  </div>
{/if}
<div class="stage mt">
  <section class="card canvas" aria-label="Mechanism canvas">
    {#key `${session.currentStateId}/${String(showsProduct)}`}
      <div in:fade={{ duration: fadeMilliseconds }}>
        <MoleculeCanvas
          {drawing}
          arrows={drawnArrows}
          interactive={session.phase === "drawing"}
          selectedTargetId={pendingTargetId}
          {destinations}
          onPick={pickTarget}
        >
          {#snippet overlay()}
            {#each ringedTargets as target (target.pickTargetId)}
              <circle
                class="tutorial-ring"
                cx={target.center.x}
                cy={target.center.y}
                r={target.radius + 5}
              />
            {/each}
            {#if session.phase === "stereoQuestion" && stereo !== null}
              <g class="question-targets">
                {#each stereo.targets as target (target.targetId)}
                  <g
                    class="question-target"
                    class:set={target.isSet}
                    role="button"
                    tabindex="0"
                    aria-label={`${target.accessibleName}: ${
                      target.isSet ? "set, tap to change" : "not set yet"
                    }`}
                    onclick={() => {
                      tapQuestion(target.targetId);
                    }}
                    onkeydown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        tapQuestion(target.targetId);
                      }
                    }}
                  >
                    <circle cx={target.point.x} cy={target.point.y} r="17" />
                    {#if !target.isSet}
                      <text x={target.point.x + 15} y={target.point.y - 13} class="question-mark">
                        ?
                      </text>
                    {/if}
                  </g>
                {/each}
              </g>
            {/if}
          {/snippet}
        </MoleculeCanvas>
        <!-- During the question the caption ("(S)-butan-2-ol", "racemic") gives the answer. -->
        {#if session.phase !== "stereoQuestion" && (drawing.caption || drawing.stereoLabel)}
          <p class="caption muted">
            {[drawing.caption, drawing.stereoLabel].filter(Boolean).join(" · ")}
          </p>
        {/if}
      </div>
    {/key}
    <div class="hint-line" aria-live="polite">
      {coach?.coachText ? "" : canvasInstruction(session)}
    </div>
  </section>
  <aside class="grid" style="gap:12px">
    {#if session.phase === "stereoQuestion"}
      <div class="card flat" aria-label="Stereochemistry">
        <p style="margin-top:0">Draw the product's stereochemistry, then check it.</p>
        {#if hasLimitedAttempts(session.mode)}
          <p class="small muted">
            {String(DAILY_ATTEMPTS_PER_STEP - session.wrongCheckCount)} of {String(
              DAILY_ATTEMPTS_PER_STEP,
            )} attempts left
          </p>
        {/if}
        {#if question?.racemicMixture != null}
          <label class="racemic-choice small">
            <input
              type="checkbox"
              checked={session.racemicMixtureAnswer}
              onchange={(event) => {
                update(setRacemicMixtureAnswer(session, event.currentTarget.checked));
              }}
            />
            Both enantiomers form, 50 : 50 (a racemic mixture)
          </label>
        {/if}
        <div class="card-share">
          <ShareButton {shareHash} />
        </div>
      </div>
    {:else}
      <ArrowControls
        {session}
        {update}
        {radical}
        onArrowsChanged={() => (pendingTargetId = null)}
        {shareHash}
      />
    {/if}
    <StepActionBar
      {session}
      {update}
      onArrowsChanged={() => (pendingTargetId = null)}
      {canCheckProduct}
      checkPulses={coach?.checkPulses ?? false}
    />
    <FeedbackPanel feedback={feedbackPanelText(session)} />
    {#if learnerReportSender !== null}
      <button
        class="linkish muted small report-reaction"
        type="button"
        onclick={() => {
          openFeedbackForm({
            reportType: "reaction",
            reactionContext: reactionContextOf(session),
            reactionTitle: heading,
          });
        }}
      >
        Report a problem with this reaction
      </button>
    {/if}
  </aside>
</div>

<style>
  .report-reaction {
    justify-self: start;
  }
  .coach {
    background: var(--accent-soft);
    border-radius: 12px;
    padding: 12px 14px;
    font-weight: 600;
  }
  .coach.oops {
    background: var(--bad-soft);
  }
  .tutorial-ring {
    fill: none;
    stroke: var(--accent);
    stroke-width: 3;
    pointer-events: none;
    animation: tutorial-ring 1.2s ease-in-out infinite;
  }
  @keyframes tutorial-ring {
    50% {
      stroke-width: 6;
      stroke-opacity: 0.45;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .tutorial-ring {
      animation: none;
    }
  }
  .question-target circle {
    fill: var(--accent);
    fill-opacity: 0.14;
    stroke: var(--accent);
    stroke-width: 2;
    stroke-dasharray: 4 3;
    cursor: pointer;
  }
  .question-target.set circle {
    fill-opacity: 0.04;
    stroke-dasharray: none;
  }
  .question-target:focus {
    outline: none;
  }
  .question-target:focus circle {
    stroke-width: 3.5;
  }
  .card-share {
    display: flex;
    justify-content: flex-end;
    margin-top: 10px;
  }
  .racemic-choice {
    display: flex;
    gap: 8px;
    align-items: flex-start;
  }
  .question-mark {
    font:
      800 15px system-ui,
      sans-serif;
    fill: var(--accent);
  }
</style>
