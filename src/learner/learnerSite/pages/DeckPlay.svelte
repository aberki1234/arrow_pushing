<script lang="ts">
  // A reaction played from a deck (SPEC §5, "Decks"): its latest version, an ordinary practice
  // run, with the breadcrumb and, on the finished view, Next in deck or Deck mastered.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import { reactionVersionRef } from "../../../core/catalogue/reactionVersionRefs.js";
  import { deckOf } from "../../customDecks/deckEditing.js";
  import { deckProgressOf, nextInDeck } from "../../customDecks/deckProgress.js";
  import { storedMastery, storedProgress } from "../io/deckSaving.js";
  import { type DeckPlayContext, deckBreadcrumbText } from "../model/deckView.js";
  import { deckRouteHash } from "../model/siteRoutes.js";
  import StepScreen from "../workspaces/StepScreen.svelte";

  const {
    catalogue,
    deckId,
    reactionSlug,
  }: { catalogue: Catalogue; deckId: string; reactionSlug: string } = $props();

  const deck = $derived(deckOf(storedProgress(), deckId));
  const entry = $derived(
    catalogue.reactions.find((candidate) => candidate.reactionSlug === reactionSlug),
  );
  const catalogueSlugs = $derived(new Set(catalogue.reactions.map((each) => each.reactionSlug)));

  const context: DeckPlayContext | null = $derived(
    deck === undefined || entry === undefined || !deck.reactionSlugs.includes(reactionSlug)
      ? null
      : {
          deckHref: deckRouteHash({ routeName: "deck", deckId, addingQuery: null }),
          deckName: deck.name,
          breadcrumbText: deckBreadcrumbText(deck.name, deck.reactionSlugs, reactionSlug),
          afterRun: () => {
            const mastery = storedMastery();
            const nextSlug = nextInDeck(deck.reactionSlugs, reactionSlug, catalogueSlugs, mastery);
            const nextEntry = catalogue.reactions.find((each) => each.reactionSlug === nextSlug);
            return {
              next:
                nextSlug === null || nextEntry === undefined
                  ? null
                  : {
                      href: deckRouteHash({
                        routeName: "deckPlay",
                        deckId,
                        reactionSlug: nextSlug,
                      }),
                      title: nextEntry.title,
                    },
              isDeckMastered: deckProgressOf(deck.reactionSlugs, catalogueSlugs, mastery)
                .isAllMastered,
            };
          },
        },
  );
</script>

{#if context === null || entry === undefined}
  <div class="card mt" role="alert">
    <h2>This reaction is not in that deck</h2>
    <a class="btn" href="#/practice/decks">My decks</a>
  </div>
{:else}
  <StepScreen
    {catalogue}
    reactionVersionRef={reactionVersionRef(reactionSlug, entry.latestReactionVersion)}
    deckContext={context}
  />
{/if}
