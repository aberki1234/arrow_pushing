<script lang="ts">
  // Master's route map (SPEC §1 "Master", variant B), laid out as Synfacts draws a route (owner,
  // 2026-12-05): structures in 3, 2 or 1 columns by the map's width, a snake of rows (left to
  // right, then right to left) joined by a down arrow under each row's last structure, so the map
  // never scrolls sideways. Each step is an arrow with its button and conditions; "not drawn"
  // arrows are dashed. masterView.ts decides what is shown and where; a hidden structure is "?".
  // A step that prepares a reagent draws that reagent small on its arrow, above its button.
  import type { SchemeState } from "../../../core/catalogue/catalogueReading.js";
  import type { CatalogueAbbreviatedGroup } from "../../../core/catalogue/catalogueReading.js";
  import {
    type SchemeDrawing,
    conditionsLabelParts,
    drawSchemeState,
  } from "../../../drawing/moleculeDrawing/scheme/schemeDrawing.js";
  import {
    type MasterMapItem,
    masterMapColumnCount,
    masterMapLayout,
  } from "../model/masterView.js";
  import SchemeSpecies from "./SchemeSpecies.svelte";
  import SchemeText from "./SchemeText.svelte";

  const { items }: { items: readonly MasterMapItem[] } = $props();

  /** The map's structures against the cards'. */
  const MAP_STRUCTURE_SCALE = 1.1;
  /** A reagent made by a step, drawn on its arrow: smaller than the structures on the line. */
  const REAGENT_STRUCTURE_SCALE = 0.7;

  let map: HTMLDivElement | undefined = $state();
  let width = $state(0);
  const columnCount = $derived(masterMapColumnCount(width));
  const cells = $derived(masterMapLayout(items, columnCount));
  const gridColumns = $derived(
    [
      ...Array.from({ length: columnCount - 1 }, () => "minmax(0, 1fr) auto"),
      "minmax(0, 1fr)",
    ].join(" "),
  );
  /** A down arrow in the last column keeps its conditions on its left, inside the card. */
  const lastGridColumn = $derived(2 * columnCount - 1);

  // The columns follow the map's width (one column where ResizeObserver is missing, as in jsdom).
  $effect(() => {
    const element = map;
    if (element === undefined) {
      return;
    }
    const measure = (): void => {
      width = element.clientWidth;
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  });

  // On a small screen, bring the open step into view if it starts below the fold.
  $effect(() => {
    const next = map?.querySelector<HTMLElement>(".master-arrow.next");
    if (next !== null && next !== undefined && typeof next.scrollIntoView === "function") {
      next.scrollIntoView({ block: "nearest" });
    }
  });

  function drawingOf(
    state: SchemeState,
    abbreviatedGroups: readonly CatalogueAbbreviatedGroup[],
  ): SchemeDrawing {
    try {
      return drawSchemeState(state, abbreviatedGroups, { mainSpeciesOnly: true });
    } catch {
      return { species: [] };
    }
  }
</script>

{#snippet arrowLabels(arrow: MasterMapItem)}
  {#if arrow.itemKind === "notDrawn"}
    {#each arrow.conditionLines as line, lineNumber (lineNumber)}
      <span class="master-conditions"><SchemeText text={line} /></span>
    {/each}
  {:else if arrow.itemKind === "step"}
    {#if arrow.reagentState !== null}
      <div
        class="master-reagent scheme"
        role="img"
        aria-label="Reagent made in step {arrow.stepNumber}"
      >
        <SchemeSpecies
          drawing={drawingOf(arrow.reagentState, arrow.reagentAbbreviatedGroups)}
          structureScale={REAGENT_STRUCTURE_SCALE}
        />
      </div>
    {/if}
    {#if arrow.status === "locked"}
      <span class="master-step-button" aria-disabled="true">🔒 Step {arrow.stepNumber}</span>
    {:else}
      <a class="master-step-button" class:done={arrow.status === "done"} href={arrow.stepHash}>
        {arrow.status === "done" ? "✓" : "▸"} Step {arrow.stepNumber}
      </a>
    {/if}
    {#if arrow.reactionTitle !== null}
      <span class="tiny master-step-name">{arrow.reactionTitle}</span>
    {/if}
  {/if}
{/snippet}

{#snippet arrowConditions(arrow: MasterMapItem, part: "above" | "below")}
  {#if arrow.itemKind === "step"}
    {@const conditions = conditionsLabelParts(arrow.conditionsLabel)}
    <span class="master-conditions"><SchemeText text={conditions[part]} /></span>
  {:else if arrow.itemKind === "notDrawn" && part === "below"}
    <span class="tiny muted">not drawn</span>
  {/if}
{/snippet}

<div class="master-map card" role="group" aria-label="Route map" bind:this={map}>
  <div
    class="master-map-in"
    class:one-column={columnCount === 1}
    style:grid-template-columns={gridColumns}
  >
    {#each cells as cell, position (position)}
      {#if cell.cellKind === "structure"}
        {@const item = cell.item}
        {#if item.itemKind === "structure"}
          <div
            class="master-structure"
            class:target={item.isTarget}
            style:grid-row={cell.gridRow}
            style:grid-column={cell.gridColumn}
          >
            {#if item.state === null}
              <span class="scheme-hidden" role="img" aria-label="Structure hidden">?</span>
              <span class="tiny muted">after step {item.hiddenUntilStep}</span>
            {:else}
              <div class="master-species scheme">
                <SchemeSpecies
                  drawing={drawingOf(item.state, item.abbreviatedGroups)}
                  structureScale={MAP_STRUCTURE_SCALE}
                />
              </div>
              {#if item.isTarget}
                <span class="tiny master-target-label">Target</span>
              {/if}
            {/if}
          </div>
        {/if}
      {:else}
        <div
          class="master-arrows {cell.direction}"
          class:labels-left={columnCount > 1 && cell.gridColumn === lastGridColumn}
          style:grid-row={cell.gridRow}
          style:grid-column={cell.gridColumn}
        >
          {#each cell.arrows as arrow, arrowPosition (arrowPosition)}
            <div
              class="master-arrow {cell.direction}"
              class:not-drawn={arrow.itemKind === "notDrawn"}
              class:next={arrow.itemKind === "step" && arrow.status === "open"}
              class:locked={arrow.itemKind === "step" && arrow.status === "locked"}
            >
              {#if cell.direction === "down"}
                <span class="master-line"></span>
                <div class="master-side">
                  {@render arrowLabels(arrow)}
                  {@render arrowConditions(arrow, "above")}
                  {@render arrowConditions(arrow, "below")}
                </div>
              {:else}
                <div class="master-above">
                  {@render arrowLabels(arrow)}
                  {@render arrowConditions(arrow, "above")}
                </div>
                <span class="master-line"></span>
                <div class="master-below">{@render arrowConditions(arrow, "below")}</div>
              {/if}
            </div>
          {/each}
        </div>
      {/if}
    {/each}
  </div>
</div>
