<script lang="ts">
  // A deck on My decks (SPEC §5, "Decks"): its name, an optional line on what it is for, the
  // progress line and bar, and Practise next. Start here's suggestion (SPEC §5) is outlined,
  // labelled "Suggested for you" and scrolled to the middle of the screen.
  import type { DeckProgress } from "../../customDecks/deckProgress.js";
  import { scrollToSuggestion } from "./scrollToSuggestion.js";
  import { deckProgressText, masteredShare, practiseNextVerb } from "../model/deckView.js";

  const {
    name,
    deckHref,
    description = null,
    progress,
    practiseNextHref,
    practiseNextTitle,
    onPractiseNext,
    suggested = false,
  }: {
    name: string;
    deckHref: string;
    description?: string | null;
    progress: DeckProgress;
    /** null when every reaction is mastered (or none is left). */
    practiseNextHref: string | null;
    practiseNextTitle: string;
    /** Called before following Practise next (a starter deck is saved first). */
    onPractiseNext?: (event: MouseEvent) => void;
    suggested?: boolean;
  } = $props();
</script>

<li class="card deck-card" class:suggested use:scrollToSuggestion={suggested}>
  {#if suggested}<span class="suggested-label small">Suggested for you</span>{/if}
  <div class="row spread">
    <h2><a href={deckHref}>{name}</a></h2>
    <span class="small">{deckProgressText(progress)}</span>
  </div>
  {#if description !== null}<p class="small muted">{description}</p>{/if}
  <div class="bar" role="presentation">
    <i style={`width:${String(masteredShare(progress))}%`}></i>
  </div>
  <div class="row mt">
    {#if practiseNextHref !== null}
      <a class="btn sm primary" href={practiseNextHref} onclick={onPractiseNext}>
        {practiseNextVerb(progress)}: {practiseNextTitle}
      </a>
    {:else if progress.isAllMastered}
      <span class="pill good">All mastered ✓</span>
    {/if}
    <a class="btn sm" href={deckHref}>Open</a>
  </div>
</li>
