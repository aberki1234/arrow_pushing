<script lang="ts">
  // The "＋ Deck" button on a reaction (SPEC §5, "Decks"): a small menu of the learner's decks,
  // ticked where the reaction is in them, and a field to name a new deck holding it. Reports
  // what the learner chose; the host saves it.
  import type { Deck } from "../../learnerProgress/learnerProgress.js";
  import { MAXIMUM_DECK_REACTIONS } from "../../customDecks/deckEditing.js";

  const {
    decks,
    reactionSlug,
    onToggle,
    onCreate,
  }: {
    decks: readonly Deck[];
    reactionSlug: string;
    onToggle: (deckId: string, isIn: boolean) => void;
    onCreate: (name: string) => void;
  } = $props();

  let open = $state(false);
  let newName = $state("");
  const holding = $derived(decks.filter((deck) => deck.reactionSlugs.includes(reactionSlug)));
  const label = $derived.by(() => {
    if (holding.length === 0) {
      return "＋ Deck";
    }
    return holding.length === 1
      ? `✓ In “${holding[0]?.name ?? ""}”`
      : `✓ In ${String(holding.length)} decks`;
  });

  function create(): void {
    if (newName.trim() !== "") {
      onCreate(newName);
      newName = "";
    }
  }
</script>

<div class="deck-menu-anchor">
  <button
    class="btn sm"
    class:in-deck={holding.length > 0}
    type="button"
    aria-expanded={open}
    onclick={() => (open = !open)}
  >
    {label}
  </button>
  {#if open}
    <div class="deck-menu card" role="group" aria-label="Add to a deck">
      <p class="small muted">Add to a deck</p>
      {#each decks as deck (deck.deckId)}
        {@const isIn = deck.reactionSlugs.includes(reactionSlug)}
        <label class="deck-menu-row">
          <input
            type="checkbox"
            checked={isIn}
            disabled={!isIn && deck.reactionSlugs.length >= MAXIMUM_DECK_REACTIONS}
            onchange={() => {
              onToggle(deck.deckId, !isIn);
            }}
          />
          {deck.name} <span class="muted small">({deck.reactionSlugs.length})</span>
        </label>
      {/each}
      <div class="row deck-menu-new">
        <input
          type="text"
          placeholder="New deck name"
          aria-label="New deck name"
          maxlength="80"
          bind:value={newName}
          onkeydown={(event) => {
            if (event.key === "Enter") {
              create();
            }
          }}
        />
        <button class="btn sm" type="button" onclick={create}>Create</button>
      </div>
      <button class="btn sm primary mt" type="button" onclick={() => (open = false)}>Done</button>
    </div>
  {/if}
</div>
