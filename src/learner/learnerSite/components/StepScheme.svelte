<script lang="ts">
  // The reaction above the step canvas (item 6, conditions shown prominently; decided 2026-12-05
  // from the prototype's variant A): the cards' scheme (ReactionScheme.svelte) with the start
  // state, the conditions on the arrow and a "?" box. It is measured whenever its width changes
  // so the whole reaction is always on screen: the structures shrink and the conditions keep
  // their size, and when the structures would get too small the arrow moves under them
  // (stepScheme.ts). Without ResizeObserver (tests) it keeps the wide-screen layout. The step
  // screen mounts it afresh for each reaction, so its measurements belong to one reaction.
  import type { SessionReaction } from "../../stepSession/sessionReaction.js";
  import {
    type StepSchemeLayout,
    startSchemeStateOf,
    stepSchemeLayout,
  } from "../model/stepScheme.js";
  import ReactionScheme from "./ReactionScheme.svelte";

  const { reaction }: { reaction: SessionReaction } = $props();

  let frame: HTMLElement | undefined = $state();
  // The arrow's width on one line (its conditions unwrapped): kept while the arrow sits on a
  // second line, where its conditions may wrap, so the choice of layout never flips back and forth.
  let oneLineOtherWidth = 0;
  const UNMEASURED = { availableWidth: 0, structuresWidth: 0, plusesWidth: 0, otherWidth: 0 };
  let layout: StepSchemeLayout = $state(stepSchemeLayout(UNMEASURED));

  /** The width inside the card's padding. */
  function contentWidth(element: HTMLElement): number {
    const style = getComputedStyle(element);
    return (
      element.clientWidth -
      Number.parseFloat(style.paddingLeft) -
      Number.parseFloat(style.paddingRight)
    );
  }

  /** The widths at the current layout, turned back into scale-1 structure widths. */
  function measure(element: HTMLElement): void {
    const scheme = element.querySelector(".scheme");
    if (scheme === null) {
      return;
    }
    let structuresWidth = 0;
    let plusesWidth = 0;
    let otherWidth = 0;
    // The gap between neighbouring items is counted with the item after it.
    const gap = Number.parseFloat(getComputedStyle(scheme).columnGap) || 0;
    for (const child of scheme.children) {
      const width = child.getBoundingClientRect().width + gap;
      if (child.matches("svg.scheme-species")) {
        structuresWidth += (width - gap) / layout.structureScale;
        plusesWidth += gap;
      } else if (child.matches(".scheme-plus")) {
        plusesWidth += width;
      } else if (!child.matches(".scheme-break")) {
        otherWidth += width;
      }
    }
    if (!layout.wrapsBeforeArrow) {
      oneLineOtherWidth = otherWidth;
    }
    const next = stepSchemeLayout({
      // A pixel to spare, so rounding never pushes the last structure onto a new line.
      availableWidth: contentWidth(element) - 1,
      structuresWidth,
      plusesWidth,
      otherWidth: oneLineOtherWidth,
    });
    if (
      Math.abs(next.structureScale - layout.structureScale) > 0.01 ||
      next.wrapsBeforeArrow !== layout.wrapsBeforeArrow
    ) {
      layout = next;
    }
  }

  $effect(() => {
    const element = frame;
    if (element === undefined || typeof ResizeObserver === "undefined") {
      return;
    }
    const observer = new ResizeObserver(() => {
      measure(element);
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  });
</script>

<figure class="card step-scheme" aria-label="The reaction" bind:this={frame}>
  <ReactionScheme
    startState={startSchemeStateOf(reaction)}
    productState={null}
    conditionsLabel={reaction.conditionsLabel}
    abbreviatedGroups={reaction.abbreviatedGroups}
    structureScale={layout.structureScale}
    wrapsBeforeArrow={layout.wrapsBeforeArrow}
    mainSpeciesOnly
  />
  {#if reaction.acidLabel !== "" || reaction.baseLabel !== ""}
    <!-- The acid and base the proton transfers use, so a learner never has to guess. -->
    <p class="scheme-acid-base small">
      {#if reaction.acidLabel !== ""}<span><b>Acid:</b> {reaction.acidLabel}</span>{/if}
      {#if reaction.baseLabel !== ""}<span><b>Base:</b> {reaction.baseLabel}</span>{/if}
    </p>
  {/if}
</figure>
