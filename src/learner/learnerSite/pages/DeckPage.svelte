<script lang="ts">
  // A saved deck (SPEC §5, "Decks"): its progress, Practise next, Share, ＋ Add reactions and its
  // reactions in order with ↑ ↓ and Remove; Rename and Delete. With an adding query the page is
  // the library in adding mode instead: "Adding to <deck>", ＋ Add / ✓ Added on every reaction,
  // "Add all N shown" and Done.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import {
    deckOf,
    withDeckDeleted,
    withDeckRenamed,
    withReactionMoved,
    withReactionRemoved,
    withReactionsAdded,
  } from "../../customDecks/deckEditing.js";
  import { deckProgressOf } from "../../customDecks/deckProgress.js";
  import { changeStoredProgress, storedMastery, storedProgress } from "../io/deckSaving.js";
  import DeckHeading from "../components/DeckHeading.svelte";
  import DeckReactionList from "../components/DeckReactionList.svelte";
  import PracticeViewSwitch from "../components/PracticeViewSwitch.svelte";
  import ShareButton from "../components/ShareButton.svelte";
  import { deckLinkHash, practiseNextVerb } from "../model/deckView.js";
  import { deckRouteHash } from "../model/siteRoutes.js";
  import PracticeLibrary from "../workspaces/PracticeLibrary.svelte";

  const {
    catalogue,
    deckId,
    addingQuery,
  }: { catalogue: Catalogue; deckId: string; addingQuery: string | null } = $props();

  let progress = $state.raw(storedProgress());
  const mastery = storedMastery();
  const deck = $derived(deckOf(progress, deckId));
  const catalogueSlugs = $derived(new Set(catalogue.reactions.map((entry) => entry.reactionSlug)));
  const deckProgress = $derived(
    deck === undefined ? null : deckProgressOf(deck.reactionSlugs, catalogueSlugs, mastery),
  );
  let shownSlugs: string[] = $state([]);
  let renaming = $state(false);
  let confirmingDelete = $state(false);

  const playHref = (reactionSlug: string): string =>
    deckRouteHash({ routeName: "deckPlay", deckId, reactionSlug });
  const deckHref = $derived(deckRouteHash({ routeName: "deck", deckId, addingQuery: null }));

  function titleOf(reactionSlug: string): string {
    return catalogue.reactions.find((entry) => entry.reactionSlug === reactionSlug)?.title ?? "";
  }

  function focusOnMount(input: HTMLInputElement): void {
    input.focus();
    input.select();
  }

  function rename(name: string): void {
    progress = changeStoredProgress((current, now) => withDeckRenamed(current, deckId, name, now));
    renaming = false;
  }

  function toggle(reactionSlug: string, isIn: boolean): void {
    progress = changeStoredProgress((current, now) =>
      isIn
        ? withReactionRemoved(current, deckId, reactionSlug, now)
        : withReactionsAdded(current, deckId, [reactionSlug], now),
    );
  }

  function deleteDeck(): void {
    changeStoredProgress((current) => withDeckDeleted(current, deckId));
    window.location.hash = deckRouteHash({ routeName: "decks" });
  }
</script>

<p class="small muted mt"><a href="#/practice/decks">‹ My decks</a></p>
{#if deck === undefined || deckProgress === null}
  <div class="card mt" role="alert">
    <h1>Deck not found</h1>
    <p class="muted">It may have been deleted, or made on another device.</p>
    <a class="btn" href="#/practice/decks">My decks</a>
  </div>
{:else if addingQuery !== null}
  <PracticeViewSwitch current="library" deckCount={progress.decks?.length ?? 0} />
  <div class="card flat adding-banner" role="status">
    <strong>Adding to “{deck.name}”</strong>
    <span class="muted small">· {deck.reactionSlugs.length} reactions</span>
    <span class="spacer"></span>
    <button
      class="btn sm"
      type="button"
      onclick={() => {
        progress = changeStoredProgress((current, now) =>
          withReactionsAdded(current, deckId, shownSlugs, now),
        );
      }}
    >
      Add all {shownSlugs.length} shown
    </button>
    <a class="btn sm primary" href={deckHref}>Done</a>
  </div>
  <PracticeLibrary
    {catalogue}
    practiceQuery={addingQuery}
    filterHash={(filterQuery: string) =>
      deckRouteHash({ routeName: "deck", deckId, addingQuery: filterQuery })}
    onShown={(reactionSlugs: string[]) => {
      shownSlugs = reactionSlugs;
    }}
  >
    {#snippet cardAction(reactionSlug: string)}
      {@const isIn = deck.reactionSlugs.includes(reactionSlug)}
      <div class="row">
        <button
          class="btn sm"
          class:in-deck={isIn}
          type="button"
          aria-pressed={isIn}
          onclick={() => {
            toggle(reactionSlug, isIn);
          }}
        >
          {isIn ? "✓ Added" : "＋ Add"}
        </button>
      </div>
    {/snippet}
  </PracticeLibrary>
{:else}
  <DeckHeading name={deck.name} progress={deckProgress}>
    {#snippet title()}
      {#if renaming}
        <input
          class="deck-name-input"
          type="text"
          maxlength="80"
          aria-label="Deck name"
          value={deck.name}
          use:focusOnMount
          onkeydown={(event) => {
            if (event.key === "Enter") {
              rename(event.currentTarget.value);
            }
          }}
          onblur={(event) => {
            rename(event.currentTarget.value);
          }}
        />
      {:else}
        <h1 class="deck-title">
          {deck.name}
          <button class="linkish small" type="button" onclick={() => (renaming = true)}>
            Rename
          </button>
        </h1>
      {/if}
    {/snippet}
    {#snippet actions()}
      {#if deckProgress.practiseNextSlug !== null}
        <a class="btn primary" href={playHref(deckProgress.practiseNextSlug)}>
          {practiseNextVerb(deckProgress)}: {titleOf(deckProgress.practiseNextSlug)}
        </a>
      {:else if deckProgress.isAllMastered}
        <span class="pill good">All mastered ✓</span>
      {/if}
      <ShareButton shareHash={deckLinkHash(deck)} />
      <a class="btn sm" href={deckRouteHash({ routeName: "deck", deckId, addingQuery: "" })}>
        ＋ Add reactions
      </a>
    {/snippet}
  </DeckHeading>
  {#if deck.reactionSlugs.length === 0}
    <div class="card flat mt">
      <p class="muted">This deck is empty. Add reactions from the library with ＋ Add reactions.</p>
    </div>
  {/if}
  <DeckReactionList
    {catalogue}
    progress={deckProgress}
    {playHref}
    editable={true}
    onMove={(reactionSlug: string, by: -1 | 1) => {
      progress = changeStoredProgress((current, now) =>
        withReactionMoved(current, deckId, reactionSlug, by, now),
      );
    }}
    onRemove={(reactionSlug: string) => {
      toggle(reactionSlug, true);
    }}
  />
  <div class="row mt2">
    {#if confirmingDelete}
      <span class="small">Delete “{deck.name}”? Your progress on its reactions stays.</span>
      <button class="btn sm" type="button" onclick={deleteDeck}>Delete</button>
      <button class="btn sm" type="button" onclick={() => (confirmingDelete = false)}>Keep</button>
    {:else}
      <button class="linkish small muted" type="button" onclick={() => (confirmingDelete = true)}>
        Delete deck
      </button>
    {/if}
  </div>
{/if}
