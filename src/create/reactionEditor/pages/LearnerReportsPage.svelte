<script lang="ts">
  // The owner's Feedback page (docs/SPEC.md §5, "Feedback form"): learner reports from the
  // learner site's feedback form, newest first, 50 at a time, each with its type, message,
  // reaction, page, screenshot (click to see it full size), GitHub issue, and Delete (the report
  // and its screenshot go; the issue stays on GitHub).
  import { reactionContextLine } from "../../../learner/learnerReportSending/learnerReportSending.js";
  import { LEARNER_REPORT_TYPE_TO_LABEL } from "../../../core/learnerReports/learnerReportIssue.js";
  import type {
    ContributorClient,
    ListedLearnerReport,
  } from "../model/contributorClientInterface.js";

  const { client }: { client: Pick<ContributorClient, "learnerReports" | "deleteLearnerReport"> } =
    $props();

  /** As backendServer/routes/learnerReportRoutes.ts LEARNER_REPORTS_PER_PAGE. */
  const REPORTS_PER_PAGE = 50;

  let learnerReports = $state.raw<ListedLearnerReport[] | null>(null);
  let mayHaveMore = $state(false);
  let problem = $state("");
  let enlargedScreenshot = $state<string | null>(null);

  async function loadPage(beforeId: number | null): Promise<void> {
    try {
      const page = await client.learnerReports(beforeId);
      learnerReports = [...(beforeId === null ? [] : (learnerReports ?? [])), ...page];
      mayHaveMore = page.length === REPORTS_PER_PAGE;
    } catch (error) {
      problem = error instanceof Error ? error.message : String(error);
    }
  }

  $effect(() => {
    void loadPage(null);
  });

  async function deleteReport(learnerReport: ListedLearnerReport): Promise<void> {
    if (!window.confirm(`Delete report ${String(learnerReport.reportId)} and its screenshot?`)) {
      return;
    }
    const outcome = await client.deleteLearnerReport(learnerReport.reportId);
    if (outcome.outcome === "refused") {
      problem = outcome.reason;
      return;
    }
    learnerReports = (learnerReports ?? []).filter(
      (listed) => listed.reportId !== learnerReport.reportId,
    );
  }

  function receivedText(isoText: string): string {
    return new Date(isoText).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  }
</script>

<h2 class="mt2">Feedback</h2>
<p class="small muted">
  Learner reports from the site's feedback form. Messages are also public GitHub issues; screenshots
  are only here.
</p>
{#if problem !== ""}
  <p class="small message bad" role="alert">{problem}</p>
{/if}
{#if learnerReports === null}
  {#if problem === ""}<p class="small muted">Loading…</p>{/if}
{:else if learnerReports.length === 0}
  <p class="small muted">No reports yet.</p>
{:else}
  {#each learnerReports as learnerReport (learnerReport.reportId)}
    <article
      class="card flat mt learner-report"
      aria-label={`Report ${String(learnerReport.reportId)}`}
    >
      <p class="small muted">
        #{learnerReport.reportId} · {receivedText(learnerReport.receivedAt)} ·
        <b>{LEARNER_REPORT_TYPE_TO_LABEL[learnerReport.reportType]}</b>
        {#if learnerReport.issueAddress !== null}
          · <a href={learnerReport.issueAddress} target="_blank" rel="noopener">
            issue #{learnerReport.githubIssueNumber}
          </a>
        {:else}
          · no issue
        {/if}
      </p>
      <p class="report-message">{learnerReport.message}</p>
      {#if learnerReport.reactionContext !== null}
        <p class="small">
          {reactionContextLine(
            learnerReport.reactionContext,
            learnerReport.reactionContext.reactionSlug,
          )}
        </p>
      {/if}
      {#if learnerReport.pageAddress !== null}
        <p class="small muted">Page: <code>{learnerReport.pageAddress}</code></p>
      {/if}
      {#if learnerReport.screenshotDataUrl !== null}
        <button
          class="screenshot-button"
          type="button"
          onclick={() => (enlargedScreenshot = learnerReport.screenshotDataUrl)}
        >
          <img
            src={learnerReport.screenshotDataUrl}
            alt={`Screenshot of report ${String(learnerReport.reportId)}`}
          />
        </button>
      {/if}
      <button class="btn sm" type="button" onclick={() => void deleteReport(learnerReport)}>
        Delete
      </button>
    </article>
  {/each}
  {#if mayHaveMore}
    <button
      class="btn mt"
      type="button"
      onclick={() => void loadPage(learnerReports?.at(-1)?.reportId ?? null)}
    >
      Older reports
    </button>
  {/if}
{/if}

{#if enlargedScreenshot !== null}
  <button class="enlarged" type="button" onclick={() => (enlargedScreenshot = null)}>
    <img src={enlargedScreenshot} alt="The screenshot, full size" />
  </button>
{/if}

<style>
  .learner-report {
    display: grid;
    gap: 6px;
    justify-items: start;
  }
  .learner-report p {
    margin: 0;
  }
  .report-message {
    white-space: pre-wrap;
  }
  .screenshot-button {
    padding: 0;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: none;
    cursor: zoom-in;
  }
  .screenshot-button img {
    display: block;
    max-height: 140px;
    max-width: 100%;
    border-radius: 8px;
  }
  .enlarged {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 16px;
    border: 0;
    background: rgb(0 0 0 / 70%);
    cursor: zoom-out;
  }
  .enlarged img {
    max-width: 100%;
    max-height: 100%;
  }
</style>
