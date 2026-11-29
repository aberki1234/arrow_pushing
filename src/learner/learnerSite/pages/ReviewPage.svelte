<script lang="ts">
  // The Review tab (SPEC §1 "Review", prototype variant A, decided 2026-11-29): past mistakes on a
  // spaced schedule, mixed. One button starts a sitting; the chips only narrow what it plays. What
  // is shown is worked out in model/reviewView.ts; a sitting is played by ReviewSitting.svelte.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import { localDateText } from "../../../core/catalogue/catalogueReading.js";
  import { readProgress } from "../../learnerProgress/learnerProgress.js";
  import { type StackFilter, WHOLE_REVIEW } from "../../spacedReview/reviewSitting.js";
  import { browserStorage } from "../io/browserStorage.js";
  import ReactionCard from "../components/ReactionCard.svelte";
  import { reviewPageView, scheduleInputsOf } from "../model/reviewView.js";
  import ReviewSitting from "../workspaces/ReviewSitting.svelte";

  const { catalogue }: { catalogue: Catalogue } = $props();

  let stackFilter: StackFilter = $state.raw(WHOLE_REVIEW);
  let sittingOpen = $state(false);
  // Read again whenever a sitting closes, so the page shows the new schedule.
  let runs = $state.raw(readProgress(browserStorage).runs);

  const view = $derived(
    reviewPageView(scheduleInputsOf(catalogue, runs), localDateText(new Date()), stackFilter),
  );

  function closeSitting(): void {
    sittingOpen = false;
    runs = readProgress(browserStorage).runs;
  }

  function plural(count: number, word: string): string {
    return `${String(count)} ${word}${count === 1 ? "" : "s"}`;
  }

  const DAY_LABELS = ["today", "tmrw", "+2d", "+3d", "+4d", "+5d", "+6d"];
</script>

{#if sittingOpen}
  <ReviewSitting {catalogue} {stackFilter} endSitting={closeSitting} />
{:else}
  <h1 class="mt">Review</h1>
  <p class="muted">Your past mistakes come back just before you would forget them.</p>

  <section class="card hero review-hero" aria-label="Today's review">
    {#if view.pageState === "nothingYet"}
      <h2>Nothing to review yet</h2>
      <p class="muted">
        Reactions you get wrong, and mistakes you make, come back here on a schedule.
      </p>
      <div class="row">
        <a class="btn" href="#/daily">Today's puzzle</a>
        <a class="btn" href="#/practice">Go to Practice</a>
      </div>
    {:else if view.dueCount === 0}
      <h2>All caught up ✓</h2>
      <p class="muted">
        {view.nextReviewText ?? ""} Mistakes you make in Practice, Daily or Learn come back here.
      </p>
      <a class="btn" href="#/practice">Go to Practice</a>
    {:else}
      <div class="row spread">
        <div>
          <div class="big-number">{view.dueCount} to review</div>
          <div class="small muted">
            about {view.minutes} min · {plural(view.reactionRedoCount, "reaction")} you got wrong ·
            {plural(view.mistakeRetestCount, "mistake")} to try in a new reaction
          </div>
        </div>
        <button
          class="btn primary big-start"
          type="button"
          onclick={() => {
            sittingOpen = true;
          }}
        >
          Review past mistakes →
        </button>
      </div>
    {/if}
  </section>

  {#if view.pageState !== "nothingYet"}
    <div class="card flat mt">
      <div class="row">
        <span class="small muted">Only review</span>
        {#each view.familyChips as chip (chip.label)}
          <button
            class="chip"
            type="button"
            aria-pressed={chip.isChosen}
            disabled={chip.dueCount === 0 && !chip.isChosen}
            onclick={() => {
              stackFilter = chip.stackFilter;
            }}
          >
            {chip.label} · {chip.dueCount}
          </button>
        {/each}
      </div>
      {#if view.classChips.length > 0}
        <div class="row type-chips">
          <span class="small muted">Type</span>
          {#each view.classChips as chip (chip.label)}
            <button
              class="chip"
              type="button"
              aria-pressed={chip.isChosen}
              onclick={() => {
                stackFilter = chip.stackFilter;
              }}
            >
              {chip.label} · {chip.dueCount}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  {#if view.queueCards.length > 0}
    <h2 class="mt">In this review</h2>
    <ul class="reaction-list" aria-label="Review queue">
      {#each view.queueCards as card, index (`${card.play.itemKey}/${card.entry.reactionSlug}`)}
        <li>
          <ReactionCard entry={card.entry}>
            {#snippet details()}
              <div class="small muted">{index + 1} of {view.dueCount}</div>
              <span
                class="pill"
                class:warn={card.play.itemKind === "reactionRedo"}
                class:new={card.play.itemKind === "mistakeRetest"}
              >
                {card.label}
              </span>
              <h2>{card.entry.title}</h2>
              <p class="small muted">{card.detail}</p>
            {/snippet}
          </ReactionCard>
        </li>
      {/each}
    </ul>
    {#if view.moreCount > 0}
      <p class="small muted">and {view.moreCount} more</p>
    {/if}
  {/if}

  {#if view.pageState !== "nothingYet"}
    <section class="card flat mt" aria-labelledby="coming-up-heading">
      <h2 id="coming-up-heading">Coming up</h2>
      <div class="row coming-up">
        {#each view.comingUpCounts as count, dayIndex (dayIndex)}
          <div class="day-count">
            <b>{count}</b><span class="small muted">{DAY_LABELS[dayIndex]}</span>
          </div>
        {/each}
      </div>
    </section>
  {/if}
{/if}

<style>
  .review-hero {
    margin-top: 12px;
  }
  .big-number {
    font-size: 2.4rem;
    font-weight: 800;
    line-height: 1.1;
  }
  .big-start {
    font-size: 1.1rem;
    padding: 14px 22px;
  }
  .type-chips {
    margin-top: 10px;
  }
  .chip[disabled] {
    opacity: 0.4;
    cursor: default;
  }
  .coming-up {
    gap: 8px;
  }
  .day-count {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 54px;
    padding: 6px 0;
    border: 1px solid var(--line);
    border-radius: 10px;
  }
</style>
