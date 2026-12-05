<script lang="ts">
  // Start here's level choice (SPEC §5, "Start here"): after the tutorial, each level and Not sure
  // open My decks with the level's starter deck suggested; a large Skip goes to the main site.
  import type { Catalogue } from "../../../core/catalogue/catalogueReading.js";
  import { levelChoicesOf } from "../../startHere/startHereSuggestion.js";

  const { catalogue }: { catalogue: Catalogue } = $props();

  const choices = $derived(catalogue.startHere ? levelChoicesOf(catalogue.startHere) : []);
</script>

<p class="small muted mt">Start here</p>
<h1>Where are you with organic chemistry?</h1>
<p class="muted small">We'll suggest a deck to carry on with. You can pick any other.</p>
<div class="level-choices mt">
  {#each choices as choice (choice.name)}
    <a class="card level-choice" href={choice.href}>
      <b>{choice.name}</b>
      <span class="small muted">{choice.description}</span>
    </a>
  {/each}
</div>
<a class="btn big-skip mt" href="#/">Skip to the main site</a>

<style>
  .level-choices {
    display: grid;
    gap: 10px;
  }
  .level-choice {
    display: grid;
    gap: 2px;
    text-decoration: none;
    color: inherit;
    min-height: 52px;
  }
  .level-choice:hover,
  .level-choice:focus-visible {
    outline: 2px solid var(--accent);
  }
</style>
