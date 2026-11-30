<script lang="ts">
  // A deck not yet in the learner's decks (SPEC §5, "Decks"): opened from a deck link ("Shared
  // with you") or a starter deck. It can be practised at once: starting any of its reactions saves
  // it to the learner's decks first, as does Save to my decks. One already saved (same name and
  // reactions) opens the saved deck instead. A link holding no valid reaction says so.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import type { UnsavedDeck } from "../../customDecks/deckLinks.js";
  import { savedDeckMatching } from "../../customDecks/deckLinks.js";
  import { deckProgressOf } from "../../customDecks/deckProgress.js";
  import { saveUnsavedDeck, storedMastery, storedProgress } from "../io/deckSaving.js";
  import DeckHeading from "../components/DeckHeading.svelte";
  import DeckReactionList from "../components/DeckReactionList.svelte";
  import ShareButton from "../components/ShareButton.svelte";
  import { deckLinkHash, practiseNextVerb } from "../model/deckView.js";
  import { deckRouteHash } from "../model/siteRoutes.js";

  const {
    catalogue,
    unsavedDeck,
    description = null,
  }: {
    catalogue: Catalogue;
    /** null: a link holding no valid reaction. */
    unsavedDeck: UnsavedDeck | null;
    /** A starter deck's line; null for a deck link. */
    description?: string | null;
  } = $props();

  const isStarter = $derived(description !== null);
  const mastery = storedMastery();
  const catalogueSlugs = $derived(new Set(catalogue.reactions.map((entry) => entry.reactionSlug)));
  const deckProgress = $derived(
    unsavedDeck === null
      ? null
      : deckProgressOf(unsavedDeck.reactionSlugs, catalogueSlugs, mastery),
  );

  $effect(() => {
    const saved =
      unsavedDeck === null ? undefined : savedDeckMatching(storedProgress(), unsavedDeck);
    if (saved !== undefined) {
      window.location.replace(
        deckRouteHash({ routeName: "deck", deckId: saved.deckId, addingQuery: null }),
      );
    }
  });

  function titleOf(reactionSlug: string): string {
    return catalogue.reactions.find((entry) => entry.reactionSlug === reactionSlug)?.title ?? "";
  }

  /** Save the deck, then go to `reactionSlug` played from it (or to the saved deck). */
  function saveAndGo(event: MouseEvent | null, reactionSlug: string | null): void {
    event?.preventDefault();
    if (unsavedDeck === null) {
      return;
    }
    const deckId = saveUnsavedDeck(unsavedDeck);
    window.location.hash =
      reactionSlug === null
        ? deckRouteHash({ routeName: "deck", deckId, addingQuery: null })
        : deckRouteHash({ routeName: "deckPlay", deckId, reactionSlug });
  }
</script>

<p class="small muted mt"><a href="#/practice/decks">‹ My decks</a></p>
{#if unsavedDeck === null || deckProgress === null}
  <div class="card mt" role="alert">
    <h1>This deck link is empty or broken</h1>
    <p class="muted">Ask whoever sent it for the link again, or browse the reactions.</p>
    <a class="btn" href="#/practice">All reactions</a>
  </div>
{:else}
  <div class="card flat shared-banner">
    {#if isStarter}
      <strong>A starter deck.</strong>
      <span class="muted small">{description}</span>
    {:else}
      <strong>Shared with you.</strong>
      <span class="muted small">Your progress counts either way.</span>
    {/if}
    <p class="small muted">
      Start a reaction and the deck is saved to your decks, where you can change it.
    </p>
    <button
      class="btn sm"
      type="button"
      onclick={() => {
        saveAndGo(null, null);
      }}
    >
      Save to my decks
    </button>
  </div>
  <DeckHeading name={unsavedDeck.name} progress={deckProgress}>
    {#snippet actions()}
      {#if deckProgress.practiseNextSlug !== null}
        {@const nextSlug = deckProgress.practiseNextSlug}
        <a
          class="btn primary"
          href={deckLinkHash(unsavedDeck)}
          onclick={(event: MouseEvent) => {
            saveAndGo(event, nextSlug);
          }}
        >
          {practiseNextVerb(deckProgress)}: {titleOf(nextSlug)}
        </a>
      {:else if deckProgress.isAllMastered}
        <span class="pill good">All mastered ✓</span>
      {/if}
      <ShareButton shareHash={deckLinkHash(unsavedDeck)} />
    {/snippet}
  </DeckHeading>
  <DeckReactionList
    {catalogue}
    progress={deckProgress}
    playHref={() => deckLinkHash(unsavedDeck)}
    onPlay={(event: MouseEvent, reactionSlug: string) => {
      saveAndGo(event, reactionSlug);
    }}
  />
{/if}
