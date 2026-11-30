<script lang="ts">
  // Practice, My decks (SPEC §5, "Decks"): the learner's decks with their progress and Practise
  // next, New deck (which opens the library in adding mode), and the starter decks, which show
  // what a deck is for. A starter deck is saved to the learner's decks when one of its reactions
  // is started.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import type { StarterDeck } from "../../../core/starterDeckFiles/starterDeckFiles.js";
  import { deckProgressOf } from "../../customDecks/deckProgress.js";
  import { saveNewDeck, saveUnsavedDeck, storedMastery, storedProgress } from "../io/deckSaving.js";
  import DeckSummaryCard from "../components/DeckSummaryCard.svelte";
  import PracticeViewSwitch from "../components/PracticeViewSwitch.svelte";
  import { deckRouteHash } from "../model/siteRoutes.js";

  const { catalogue }: { catalogue: Catalogue } = $props();

  const progress = storedProgress();
  const mastery = storedMastery();
  const decks = progress.decks ?? [];
  const catalogueSlugs = $derived(new Set(catalogue.reactions.map((entry) => entry.reactionSlug)));
  const starterDecks = $derived(catalogue.starterDecks ?? []);
  let newName = $state("");

  function titleOf(reactionSlug: string | null): string {
    return catalogue.reactions.find((entry) => entry.reactionSlug === reactionSlug)?.title ?? "";
  }

  function startStarterDeck(
    event: MouseEvent,
    starterDeck: StarterDeck,
    reactionSlug: string,
  ): void {
    event.preventDefault();
    const deckId = saveUnsavedDeck(starterDeck);
    window.location.hash = deckRouteHash({ routeName: "deckPlay", deckId, reactionSlug });
  }

  function createDeck(): void {
    const deckId = saveNewDeck(newName, []);
    window.location.hash = deckRouteHash({ routeName: "deck", deckId, addingQuery: "" });
  }
</script>

<h1 class="mt">Practice</h1>
<p class="muted">Untimed, unlimited attempts, free hints.</p>
<PracticeViewSwitch current="decks" deckCount={decks.length} />

<h2>Your decks</h2>
{#if decks.length === 0}
  <div class="card flat">
    <p class="muted">
      No decks yet. A deck is your own list of reactions to work through: a week of your course, the
      ones before an exam. You can send a deck to anyone as a link.
    </p>
    <p class="muted">
      Make one below, use <strong>＋ Deck</strong> in All reactions, or try a starter deck.
    </p>
  </div>
{/if}
<ul class="deck-list" aria-label="Your decks">
  {#each decks as deck (deck.deckId)}
    {@const deckProgress = deckProgressOf(deck.reactionSlugs, catalogueSlugs, mastery)}
    <DeckSummaryCard
      name={deck.name}
      deckHref={deckRouteHash({ routeName: "deck", deckId: deck.deckId, addingQuery: null })}
      progress={deckProgress}
      practiseNextHref={deckProgress.practiseNextSlug === null
        ? null
        : deckRouteHash({
            routeName: "deckPlay",
            deckId: deck.deckId,
            reactionSlug: deckProgress.practiseNextSlug,
          })}
      practiseNextTitle={titleOf(deckProgress.practiseNextSlug)}
    />
  {/each}
</ul>
<div class="card flat mt">
  <label class="f" for="new-deck-name">New deck</label>
  <div class="row">
    <input
      id="new-deck-name"
      type="text"
      maxlength="80"
      placeholder="e.g. CHEM2001 week 5"
      bind:value={newName}
      onkeydown={(event) => {
        if (event.key === "Enter") {
          createDeck();
        }
      }}
    />
    <button class="btn" type="button" onclick={createDeck}>Create and add reactions</button>
  </div>
</div>

{#if starterDecks.length > 0}
  <h2 class="mt2">Starter decks</h2>
  <p class="muted small">
    Ready-made decks to show what a deck does. Start one and it is saved to your decks, where you
    can change it.
  </p>
  <ul class="deck-list" aria-label="Starter decks">
    {#each starterDecks as starterDeck (starterDeck.starterDeckSlug)}
      {@const deckProgress = deckProgressOf(starterDeck.reactionSlugs, catalogueSlugs, mastery)}
      {@const nextSlug = deckProgress.practiseNextSlug}
      <DeckSummaryCard
        name={starterDeck.name}
        description={starterDeck.description}
        deckHref={deckRouteHash({
          routeName: "starterDeck",
          starterDeckSlug: starterDeck.starterDeckSlug,
        })}
        progress={deckProgress}
        practiseNextHref={nextSlug === null
          ? null
          : deckRouteHash({
              routeName: "starterDeck",
              starterDeckSlug: starterDeck.starterDeckSlug,
            })}
        practiseNextTitle={titleOf(nextSlug)}
        onPractiseNext={(event: MouseEvent) => {
          if (nextSlug !== null) {
            startStarterDeck(event, starterDeck, nextSlug);
          }
        }}
      />
    {/each}
  </ul>
{/if}
