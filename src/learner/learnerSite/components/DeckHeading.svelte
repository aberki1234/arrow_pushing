<script lang="ts">
  // The top of a deck page (SPEC §5, "Decks"): the name (or an editor for it), the progress line
  // and bar, reactions no longer on the site, and the page's buttons.
  import type { Snippet } from "svelte";
  import type { DeckProgress } from "../../customDecks/deckProgress.js";
  import { deckProgressText, masteredShare } from "../model/deckView.js";

  const {
    name,
    progress,
    title,
    actions,
  }: {
    name: string;
    progress: DeckProgress;
    /** In place of the plain heading (a saved deck's name with Rename). */
    title?: Snippet;
    actions: Snippet;
  } = $props();
</script>

{#if title}
  {@render title()}
{:else}
  <h1 class="deck-title">{name}</h1>
{/if}
<div class="row small">
  <span>{deckProgressText(progress)}</span>
  {#if progress.missingSlugs.length > 0}
    <span class="muted">· {progress.missingSlugs.length} no longer on the site</span>
  {/if}
</div>
<div class="bar" role="presentation">
  <i style={`width:${String(masteredShare(progress))}%`}></i>
</div>
<div class="row mt">{@render actions()}</div>
