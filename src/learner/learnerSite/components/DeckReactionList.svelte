<script lang="ts">
  // A deck's reactions in its order (SPEC §5, "Decks"), as the problem-set page shows its set
  // items: a number or ✓, the title (a link to play it), difficulty and a mark (Next up, Mastered,
  // Mastery n%, New). A reaction no longer in the catalogue says so. With `editable`, each has
  // ↑ ↓ and Remove from deck.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import type { DeckProgress } from "../../customDecks/deckProgress.js";
  import { difficultyDots } from "../model/learnView.js";
  import ReactionCard from "./ReactionCard.svelte";

  const {
    catalogue,
    progress,
    playHref,
    onPlay,
    editable = false,
    onMove,
    onRemove,
  }: {
    catalogue: Catalogue;
    progress: DeckProgress;
    playHref: (reactionSlug: string) => string;
    /** Called before following a reaction's link (an unsaved deck is saved first). */
    onPlay?: (event: MouseEvent, reactionSlug: string) => void;
    editable?: boolean;
    onMove?: (reactionSlug: string, by: -1 | 1) => void;
    onRemove?: (reactionSlug: string) => void;
  } = $props();

  function entryOf(reactionSlug: string): Catalogue["reactions"][number] | undefined {
    return catalogue.reactions.find((entry) => entry.reactionSlug === reactionSlug);
  }

  function markText(masteryPercent: number | null, isNext: boolean): string {
    if (isNext) {
      return "Next up";
    }
    if (masteryPercent === null) {
      return "New";
    }
    return masteryPercent === 100 ? "Mastered ✓" : `Mastery ${String(masteryPercent)}%`;
  }
</script>

<ol class="set-items deck-reactions" aria-label="Reactions in this deck">
  {#each progress.reactionMarks as mark, position (mark.reactionSlug)}
    {@const entry = entryOf(mark.reactionSlug)}
    {@const isNext = mark.reactionSlug === progress.practiseNextSlug}
    {@const isMastered = mark.masteryPercent === 100}
    <li class="set-item">
      <ReactionCard {entry} {isNext}>
        {#snippet details()}
          <h2>
            <span class="item-number" class:done={isMastered} aria-hidden="true">
              {isMastered ? "✓" : position + 1}
            </span>
            {#if entry === undefined}
              <span class="muted">{mark.reactionSlug}: no longer on the site</span>
            {:else}
              <a
                href={playHref(mark.reactionSlug)}
                onclick={(event) => onPlay?.(event, mark.reactionSlug)}
              >
                {entry.title}
              </a>
            {/if}
          </h2>
          {#if entry !== undefined}
            <div class="row">
              <span class="dots" aria-label={`difficulty ${String(entry.difficultyTier)} of 3`}>
                {difficultyDots(entry.difficultyTier)}
              </span>
              <span class="pill" class:good={isMastered} class:new={isNext}>
                {markText(mark.masteryPercent, isNext)}
              </span>
            </div>
          {/if}
          {#if editable}
            <div class="row small deck-item-tools">
              <button
                class="linkish"
                type="button"
                aria-label="Move up"
                disabled={position === 0}
                onclick={() => onMove?.(mark.reactionSlug, -1)}
              >
                ↑
              </button>
              <button
                class="linkish"
                type="button"
                aria-label="Move down"
                disabled={position === progress.reactionMarks.length - 1}
                onclick={() => onMove?.(mark.reactionSlug, 1)}
              >
                ↓
              </button>
              <button class="linkish" type="button" onclick={() => onRemove?.(mark.reactionSlug)}>
                Remove from deck
              </button>
            </div>
          {/if}
        {/snippet}
      </ReactionCard>
    </li>
  {/each}
</ol>
