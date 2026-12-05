<script lang="ts">
  // Master's route map (SPEC §1 "Master", variant B): the route's structures left to right, each
  // step an arrow with its button and conditions, "not drawn" arrows dashed. Every arrow's line
  // sits at the same height, through the middle of the structures. masterView.ts decides
  // what is shown; a hidden structure is a "?" box. It scrolls sideways on a phone.
  import type { SchemeState } from "../../../core/catalogue/catalogueReading.js";
  import type { CatalogueAbbreviatedGroup } from "../../../core/catalogue/catalogueReading.js";
  import {
    type SchemeDrawing,
    conditionsLabelParts,
    drawSchemeState,
  } from "../../../drawing/moleculeDrawing/scheme/schemeDrawing.js";
  import type { MasterMapItem } from "../model/masterView.js";
  import SchemeSpecies from "./SchemeSpecies.svelte";
  import SchemeText from "./SchemeText.svelte";

  const { items }: { items: readonly MasterMapItem[] } = $props();

  /** The map's structures against the cards'. */
  const MAP_STRUCTURE_SCALE = 1.1;

  let map: HTMLDivElement | undefined = $state();

  // On a narrow screen, bring the open step into view: the map starts scrolled to it.
  $effect(() => {
    const next = map?.querySelector<HTMLElement>(".master-arrow.next");
    if (map !== undefined && next !== null && next !== undefined) {
      map.scrollLeft = Math.max(0, next.offsetLeft - (map.clientWidth - next.offsetWidth) / 2);
    }
  });

  function drawingOf(
    state: SchemeState,
    abbreviatedGroups: readonly CatalogueAbbreviatedGroup[],
  ): SchemeDrawing {
    try {
      return drawSchemeState(state, abbreviatedGroups);
    } catch {
      return { species: [] };
    }
  }
</script>

<div class="master-map card" role="group" aria-label="Route map" bind:this={map}>
  <div class="master-map-in row">
    {#each items as item, position (position)}
      {#if item.itemKind === "structure"}
        <div class="master-structure" class:target={item.isTarget}>
          {#if item.state === null}
            <span class="master-structure-top"></span>
            <span class="scheme-hidden" role="img" aria-label="Structure hidden">?</span>
            <span class="tiny muted master-structure-caption">
              after step {item.hiddenUntilStep}
            </span>
          {:else}
            <span class="master-structure-top"></span>
            <div class="master-species scheme">
              <SchemeSpecies
                drawing={drawingOf(item.state, item.abbreviatedGroups)}
                structureScale={MAP_STRUCTURE_SCALE}
              />
            </div>
            <span class="tiny master-structure-caption master-target-label">
              {item.isTarget ? "Target" : ""}
            </span>
          {/if}
        </div>
      {:else if item.itemKind === "notDrawn"}
        <div class="master-arrow not-drawn">
          <div class="master-above">
            {#each item.conditionLines as line, lineNumber (lineNumber)}
              <span class="master-conditions"><SchemeText text={line} /></span>
            {/each}
          </div>
          <span class="master-line"></span>
          <div class="master-below"><span class="tiny muted">not drawn</span></div>
        </div>
      {:else}
        {@const conditions = conditionsLabelParts(item.conditionsLabel)}
        <div
          class="master-arrow"
          class:next={item.status === "open"}
          class:locked={item.status === "locked"}
        >
          <div class="master-above">
            {#if item.status === "locked"}
              <span class="master-step-button" aria-disabled="true">🔒 Step {item.stepNumber}</span>
            {:else}
              <a
                class="master-step-button"
                class:done={item.status === "done"}
                href={item.stepHash}
              >
                {item.status === "done" ? "✓" : "▸"} Step {item.stepNumber}
              </a>
            {/if}
            {#if item.reactionTitle !== null}
              <span class="tiny master-step-name">{item.reactionTitle}</span>
            {/if}
            <span class="master-conditions"><SchemeText text={conditions.above} /></span>
          </div>
          <span class="master-line"></span>
          <div class="master-below">
            <span class="master-conditions"><SchemeText text={conditions.below} /></span>
          </div>
        </div>
      {/if}
    {/each}
  </div>
</div>
