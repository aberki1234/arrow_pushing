<script lang="ts">
  // The step action bar (issue #30): every button that moves a step on (Undo, Clear, Hint, Check;
  // Check product; Next step; Continue) and a one-line result of the last check. On a wide screen
  // it sits in the side column under the controls; on a phone site.css pins it to the bottom of
  // the screen, so the learner can draw, check and read the result without scrolling. The result
  // line is hidden from screen readers: the feedback panel (role status) already announces it.
  import {
    HINT_TIER_COUNT,
    type StepSession,
    checkArrows,
    checkStereo,
    clearArrows,
    continueToNextState,
    showNextHint,
    undoArrow,
  } from "../../stepSession/stepSession.js";
  import { stepActionBarResultLineOf } from "../model/stepScreenView.js";

  const {
    session,
    update,
    onArrowsChanged,
    canCheckProduct,
    checkPulses = false,
  }: {
    session: StepSession;
    update: (next: StepSession) => void;
    /** Called when the drawn arrows change, so the screen drops a picked source. */
    onArrowsChanged: () => void;
    /** During a stereo question: every centre is set, or the racemic answer is ticked. */
    canCheckProduct: boolean;
    /** Start here's tutorial: both arrows drawn, Check pulses. */
    checkPulses?: boolean;
  } = $props();

  const resultLine = $derived(stepActionBarResultLineOf(session));

  function change(next: StepSession): void {
    onArrowsChanged();
    update(next);
  }
</script>

<section class="step-action-bar" aria-label="Step actions">
  {#if resultLine !== null}
    <p class={`step-action-result ${resultLine.feedbackTone}`} aria-hidden="true">
      <b>{resultLine.heading}</b>
      {resultLine.firstParagraph}
    </p>
  {/if}
  <div class="row step-action-buttons">
    {#if session.phase === "drawing"}
      <button
        class="btn sm"
        type="button"
        onclick={() => {
          change(undoArrow(session));
        }}
      >
        ↶ Undo
      </button>
      <button
        class="btn sm"
        type="button"
        onclick={() => {
          change(clearArrows(session));
        }}
      >
        Clear
      </button>
      <button
        class="btn sm"
        type="button"
        disabled={session.hintsShown >= HINT_TIER_COUNT}
        onclick={() => {
          update(showNextHint(session));
        }}
      >
        💡 Hint {Math.min(session.hintsShown + 1, HINT_TIER_COUNT)}/{HINT_TIER_COUNT}
      </button>
      <span class="spacer"></span>
      <button
        class="btn primary"
        class:pulsing={checkPulses}
        type="button"
        onclick={() => {
          change(checkArrows(session));
        }}
      >
        Check
      </button>
    {:else if session.phase === "stereoQuestion"}
      <span class="spacer"></span>
      <button
        type="button"
        class="btn primary"
        disabled={!canCheckProduct}
        onclick={() => {
          update(checkStereo(session));
        }}
      >
        Check product
      </button>
    {:else if session.phase === "stepCorrect" || session.phase === "stepMissed"}
      <span class="spacer"></span>
      <button
        class={session.phase === "stepCorrect" ? "btn good" : "btn primary"}
        type="button"
        onclick={() => {
          change(continueToNextState(session));
        }}
      >
        Next step →
      </button>
    {:else if session.phase === "changeEvent"}
      <span class="spacer"></span>
      <button
        class="btn primary"
        type="button"
        onclick={() => {
          change(continueToNextState(session));
        }}
      >
        Continue →
      </button>
    {/if}
  </div>
</section>
