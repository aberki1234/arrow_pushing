<script lang="ts">
  // Practice, All reactions (item 7c): the library (workspaces/PracticeLibrary.svelte), each
  // reaction with a "＋ Deck" menu (SPEC §5, "Decks"). My decks is the other view.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import {
    withNewDeck,
    withReactionRemoved,
    withReactionsAdded,
    newDeckId,
  } from "../../customDecks/deckEditing.js";
  import { changeStoredProgress, storedProgress } from "../io/deckSaving.js";
  import AddToDeckMenu from "../components/AddToDeckMenu.svelte";
  import PracticeViewSwitch from "../components/PracticeViewSwitch.svelte";
  import { siteRouteHash } from "../model/siteRoutes.js";
  import PracticeLibrary from "../workspaces/PracticeLibrary.svelte";

  const { catalogue, practiceQuery }: { catalogue: Catalogue; practiceQuery: string } = $props();

  let progress = $state.raw(storedProgress());
  const decks = $derived(progress.decks ?? []);

  function toggle(reactionSlug: string, deckId: string, isIn: boolean): void {
    progress = changeStoredProgress((current, now) =>
      isIn
        ? withReactionsAdded(current, deckId, [reactionSlug], now)
        : withReactionRemoved(current, deckId, reactionSlug, now),
    );
  }

  function create(reactionSlug: string, name: string): void {
    progress = changeStoredProgress((current, now) =>
      withNewDeck(current, {
        deckId: newDeckId(Math.random),
        name,
        reactionSlugs: [reactionSlug],
        madeAt: now,
      }),
    );
  }
  import HowToTapLink from "../components/HowToTapLink.svelte";
</script>

<h1 class="mt">Practice</h1>
<p class="muted">Untimed, unlimited attempts, free hints. Pick a reaction.</p>
<PracticeViewSwitch current="library" deckCount={decks.length} />

<PracticeLibrary
  {catalogue}
  {practiceQuery}
  filterHash={(filterQuery: string) =>
    siteRouteHash({ routeName: "practice", practiceQuery: filterQuery })}
>
  {#snippet cardAction(reactionSlug: string)}
    <div class="row">
      <AddToDeckMenu
        {decks}
        {reactionSlug}
        onToggle={(deckId: string, isIn: boolean) => {
          toggle(reactionSlug, deckId, isIn);
        }}
        onCreate={(name: string) => {
          create(reactionSlug, name);
        }}
      />
    </div>
  {/snippet}
</PracticeLibrary>

<HowToTapLink />
