<script lang="ts">
  // The feedback form (docs/SPEC.md §5, "Feedback form"): a type, a message, an optional
  // screenshot (pasted or picked, shrunk on the device), the reaction it was opened from, and
  // the notice that the message becomes a public GitHub issue. Opens when openFeedbackForm()
  // dispatches its event (io/feedbackFormOpening.ts); sends through `send`.
  import { onMount, tick } from "svelte";
  import {
    LEARNER_REPORT_MESSAGE_MAX_LENGTH,
    type LearnerReportType,
    type ReactionContext,
  } from "../../../core/learnerReports/learnerReportCheck.js";
  import { LEARNER_REPORT_TYPE_TO_LABEL } from "../../../core/learnerReports/learnerReportIssue.js";
  import {
    type LearnerReportSendOutcome,
    type LearnerReportSender,
    learnerReportBodyOf,
    reactionContextLine,
  } from "../../learnerReportSending/learnerReportSending.js";
  import { listenForFeedbackForm } from "../io/feedbackFormOpening.js";
  import { ScreenshotError, shrunkScreenshotOf } from "../io/screenshotShrinking.js";

  const { send }: { send: LearnerReportSender } = $props();

  const REPORT_TYPES: readonly LearnerReportType[] = ["reaction", "bug", "suggestion", "other"];

  let isOpen = $state(false);
  let reportType: LearnerReportType = $state("bug");
  let message = $state("");
  let screenshotDataUrl: string | null = $state(null);
  let screenshotProblem: string | null = $state(null);
  let reactionContext: ReactionContext | null = $state.raw(null);
  let reactionTitle = $state("");
  let honeypotValue = $state("");
  let isSending = $state(false);
  let outcome: LearnerReportSendOutcome | null = $state.raw(null);
  let messageBox: HTMLTextAreaElement | undefined = $state();

  onMount(() =>
    listenForFeedbackForm((opening) => {
      reportType = opening.reportType;
      reactionContext = opening.reactionContext;
      reactionTitle = opening.reactionTitle ?? "";
      message = "";
      screenshotDataUrl = null;
      screenshotProblem = null;
      outcome = null;
      isOpen = true;
      void tick().then(() => messageBox?.focus());
    }),
  );

  function close(): void {
    isOpen = false;
  }

  function onWindowKey(event: KeyboardEvent): void {
    if (isOpen && event.key === "Escape") {
      close();
    }
  }

  async function attach(file: Blob | null | undefined): Promise<void> {
    if (file === null || file === undefined) {
      return;
    }
    screenshotProblem = null;
    try {
      screenshotDataUrl = await shrunkScreenshotOf(file);
    } catch (error) {
      screenshotProblem =
        error instanceof ScreenshotError ? error.message : "That picture could not be attached.";
    }
  }

  function onPaste(event: ClipboardEvent): void {
    const pastedFile = [...(event.clipboardData?.files ?? [])].find((file) =>
      file.type.startsWith("image/"),
    );
    if (pastedFile !== undefined) {
      event.preventDefault();
      void attach(pastedFile);
    }
  }

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    isSending = true;
    outcome = await send(
      learnerReportBodyOf({
        reportType,
        message,
        screenshotDataUrl,
        reactionContext,
        pageAddress: window.location.hash,
        honeypotValue,
      }),
    );
    isSending = false;
  }

  const OUTCOME_TO_PROBLEM: Readonly<Record<string, string>> = {
    rateLimited: "Too many reports from this network just now: try again in an hour.",
    failed: "Couldn't send that: try again in a bit.",
  };
</script>

<svelte:window onkeydown={onWindowKey} />

{#if isOpen}
  <div class="feedback-backdrop" role="presentation" onclick={close}></div>
  <div class="card feedback-form" role="dialog" aria-modal="true" aria-labelledby="feedback-title">
    <div class="row feedback-heading">
      <h2 id="feedback-title">Send feedback</h2>
      <button class="linkish" type="button" onclick={close} aria-label="Close">✕</button>
    </div>
    {#if outcome?.sendOutcome === "sent"}
      <p>Thanks, sent.</p>
      {#if outcome.issueAddress !== null}
        <p class="small">
          Follow it on GitHub (no account needed to read it):
          <a href={outcome.issueAddress} target="_blank" rel="noopener">{outcome.issueAddress}</a>
        </p>
      {/if}
      <button class="btn primary" type="button" onclick={close}>Close</button>
    {:else}
      <form onsubmit={submit} onpaste={onPaste}>
        <label class="feedback-field">
          Type
          <select bind:value={reportType}>
            {#each REPORT_TYPES as type (type)}
              <option value={type}>{LEARNER_REPORT_TYPE_TO_LABEL[type]}</option>
            {/each}
          </select>
        </label>
        <label class="feedback-field">
          Message
          <textarea
            bind:this={messageBox}
            bind:value={message}
            maxlength={LEARNER_REPORT_MESSAGE_MAX_LENGTH}
            rows="5"
            required
            placeholder="What's wrong, or what would help? You can paste a screenshot here."
          ></textarea>
        </label>
        <!-- Hidden from people: a bot that fills it in is answered as if sent. -->
        <input
          class="feedback-honeypot"
          type="text"
          name="website"
          tabindex="-1"
          autocomplete="off"
          aria-hidden="true"
          bind:value={honeypotValue}
        />
        {#if reactionContext !== null}
          <p class="small feedback-attached">
            Attached: {reactionContextLine(reactionContext, reactionTitle)}
            <button class="linkish muted" type="button" onclick={() => (reactionContext = null)}>
              Remove
            </button>
          </p>
        {/if}
        {#if screenshotDataUrl !== null}
          <div class="feedback-screenshot">
            <img src={screenshotDataUrl} alt="The attached screenshot" />
            <button class="linkish muted" type="button" onclick={() => (screenshotDataUrl = null)}>
              Remove screenshot
            </button>
          </div>
        {:else}
          <label class="small linkish feedback-attach">
            Attach a screenshot
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onchange={(event) => void attach(event.currentTarget.files?.[0])}
            />
          </label>
        {/if}
        {#if screenshotProblem !== null}<p class="small bad-text">{screenshotProblem}</p>{/if}
        <p class="small muted">
          Your message is posted publicly as a GitHub issue (the screenshot isn't). Don't include
          your name or email.
        </p>
        {#if outcome?.sendOutcome === "refused"}
          <p class="small bad-text" role="alert">Not sent: {outcome.refusalReason}.</p>
        {:else if outcome !== null}
          <p class="small bad-text" role="alert">{OUTCOME_TO_PROBLEM[outcome.sendOutcome]}</p>
        {/if}
        <div class="row">
          <button class="btn primary" type="submit" disabled={isSending || message.trim() === ""}>
            {isSending ? "Sending…" : "Send"}
          </button>
          <button class="btn" type="button" onclick={close}>Cancel</button>
        </div>
      </form>
    {/if}
  </div>
{/if}

<style>
  .feedback-backdrop {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 45%);
    z-index: 50;
  }
  .feedback-form {
    position: fixed;
    z-index: 51;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    width: min(520px, calc(100vw - 24px));
    max-height: calc(100vh - 24px);
    overflow: auto;
    display: grid;
    gap: 10px;
  }
  .feedback-heading {
    justify-content: space-between;
  }
  .feedback-heading h2 {
    margin: 0;
  }
  form {
    display: grid;
    gap: 10px;
  }
  .feedback-field {
    display: grid;
    gap: 4px;
    font-weight: 600;
  }
  .feedback-field textarea,
  .feedback-field select {
    font: inherit;
    font-weight: 400;
    padding: 8px;
    border-radius: 10px;
    border: 1px solid var(--line);
    background: var(--surface);
    color: var(--ink);
  }
  .feedback-honeypot {
    position: absolute;
    left: -10000px;
    width: 1px;
    height: 1px;
    opacity: 0;
  }
  .feedback-attach input {
    display: none;
  }
  .feedback-screenshot {
    display: grid;
    gap: 4px;
    justify-items: start;
  }
  .feedback-screenshot img {
    max-width: 100%;
    max-height: 180px;
    border: 1px solid var(--line);
    border-radius: 8px;
  }
  .bad-text {
    color: var(--bad);
  }
</style>
