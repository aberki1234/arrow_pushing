<script lang="ts">
  // A reaction as the cards show it (decided 2026-11-26, item 11): the start state's species
  // with "+" between them, an arrow with the conditions above and below, then the product or a
  // "?" box. The drawing is worked out in src/drawing/moleculeDrawing/scheme/schemeDrawing.ts (RSC
  // / ACS document style); this only renders it. The step screen (item 6, StepScheme.svelte)
  // sizes the structures alone (structureScale) and may put the arrow on a second line.
  import type {
    CatalogueAbbreviatedGroup,
    SchemeState,
  } from "../../../core/catalogue/catalogueReading.js";
  import {
    type SchemeDrawing,
    conditionsLabelParts,
    drawSchemeState,
  } from "../../../drawing/moleculeDrawing/scheme/schemeDrawing.js";
  import SchemeSpecies from "./SchemeSpecies.svelte";
  import SchemeText from "./SchemeText.svelte";

  const {
    startState,
    productState,
    conditionsLabel,
    abbreviatedGroups = [],
    structureScale = 1,
    wrapsBeforeArrow = false,
    mainSpeciesOnly = false,
  }: {
    startState: SchemeState;
    /** null: the product is hidden behind a "?" box. */
    productState: SchemeState | null;
    conditionsLabel?: string | undefined;
    abbreviatedGroups?: readonly CatalogueAbbreviatedGroup[];
    /** The structures' drawn size against the cards'; the conditions keep theirs. */
    structureScale?: number;
    /** Break the line between the start state's structures and the arrow. */
    wrapsBeforeArrow?: boolean;
    /** Draw only the largest species: the reagents are in the conditions (the step scheme). */
    mainSpeciesOnly?: boolean;
  } = $props();

  /** The drawing, or no species when the state cannot be read (the card still shows). */
  function drawingOf(state: SchemeState): SchemeDrawing {
    try {
      return drawSchemeState(state, abbreviatedGroups, { mainSpeciesOnly });
    } catch {
      return { species: [] };
    }
  }

  const startDrawing = $derived(drawingOf(startState));
  const productDrawing = $derived(productState === null ? null : drawingOf(productState));
  const conditions = $derived(conditionsLabelParts(conditionsLabel));
</script>

<div class="scheme" class:wrapped={wrapsBeforeArrow}>
  <SchemeSpecies drawing={startDrawing} {structureScale} />
  {#if wrapsBeforeArrow}<span class="scheme-break"></span>{/if}
  <div class="scheme-arrow">
    <span class="scheme-above"><SchemeText text={conditions.above} /></span>
    <span class="scheme-shaft"></span>
    <svg class="scheme-head" viewBox="0 0 9 8" aria-hidden="true">
      <path d="M9 4 L0 0.9 L1.6 4 L0 7.1 Z" />
    </svg>
    <span class="scheme-below"><SchemeText text={conditions.below} /></span>
  </div>
  {#if productDrawing === null}
    <span class="scheme-hidden" role="img" aria-label="Product hidden">?</span>
  {:else}
    <SchemeSpecies drawing={productDrawing} {structureScale} />
  {/if}
</div>
