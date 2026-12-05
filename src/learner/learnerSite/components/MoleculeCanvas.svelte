<script lang="ts">
  // Renders one state drawing (moleculeDrawing/state/stateDrawing.ts) as SVG: bonds, atom labels,
  // electron dots, annotations, curved arrows, and the pick targets the learner taps or reaches
  // with Tab and Enter. With a source picked (`destinations`, point and snap: docs/SPEC.md §3,
  // item 10g) the place nearest the pointer is previewed as a ghost arrow, with the new bond it
  // forms dashed, and a click or a touch tap picks the nearest place. Asked which atom forms a
  // bond (issue #23), each forming atom has a badge ① ② (a keyboard target too) and each
  // candidate new bond is drawn dashed, the one pointed at darker.
  // The editor may pass an `overlay` (its drag and show-H handles), drawn on top.
  import type { Snippet } from "svelte";
  import type { DrawnCurvedArrow } from "../../../drawing/moleculeDrawing/state/curvedArrowGeometry.js";
  import type { Point } from "../../../drawing/moleculeDrawing/shared/planeGeometry.js";
  import type {
    PickTarget,
    StateDrawing,
  } from "../../../drawing/moleculeDrawing/state/stateDrawing.js";
  import {
    type DestinationTarget,
    nearestDestinationTarget,
  } from "../../stepSession/destinationTargets.js";

  const {
    drawing,
    arrows,
    interactive,
    selectedTargetId,
    destinations = null,
    onPick,
    overlay,
  }: {
    drawing: StateDrawing;
    arrows: readonly { drawn: DrawnCurvedArrow; arrowClass: string }[];
    interactive: boolean;
    selectedTargetId: string | null;
    /** Where the picked source's electrons can go; null with no source picked. */
    destinations?: readonly DestinationTarget[] | null;
    onPick: (target: PickTarget) => void;
    overlay?: Snippet;
  } = $props();

  // Drawing sizes, in pixels.
  const DOT_RADIUS = 2.3;
  const CANVAS_DESCRIPTION =
    "Molecule drawing. Tab to atoms, bonds and lone pairs; press Enter to choose a source, " +
    "then a target. Escape cancels.";

  const viewBox = $derived(
    [
      drawing.viewBox.minX,
      drawing.viewBox.minY,
      drawing.viewBox.width,
      drawing.viewBox.height,
    ].join(" "),
  );

  let svgElement: SVGSVGElement | undefined = $state();
  /** Set by the first touch on the drawing; a mouse or pen moving over it clears it. */
  let touchMode = $state(false);
  /** The place nearest the pointer, kept with the list it came from. */
  let hovered = $state.raw<{
    from: readonly DestinationTarget[];
    place: DestinationTarget;
  } | null>(null);
  const preview = $derived(
    hovered !== null && destinations !== null && hovered.from === destinations && !touchMode
      ? hovered.place
      : null,
  );
  /** While asking which atom forms a bond: the forming atoms, each with its badge. */
  const choicePlaces = $derived((destinations ?? []).filter((place) => place.choiceBadge !== null));

  /** The pointer in the drawing's own units; null where there is no layout (tests). */
  function drawingPoint(event: MouseEvent): Point | null {
    let matrix: DOMMatrix | null;
    try {
      matrix = svgElement?.getScreenCTM() ?? null;
    } catch {
      // jsdom (tests) has no getScreenCTM: no layout to measure against.
      return null;
    }
    if (matrix === null) {
      return null;
    }
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: point.x, y: point.y };
  }

  /** The pick target of the element under a click, by its data-target-id. */
  function targetUnder(event: MouseEvent): PickTarget | null {
    const element =
      event.target instanceof Element ? event.target.closest("[data-target-id]") : null;
    const targetId = element?.getAttribute("data-target-id") ?? null;
    return drawing.pickTargets.find((target) => target.pickTargetId === targetId) ?? null;
  }

  function onPointerDown(event: PointerEvent): void {
    touchMode = event.pointerType === "touch";
  }

  function onPointerMove(event: PointerEvent): void {
    if (destinations === null || event.pointerType === "touch") {
      return;
    }
    touchMode = false;
    const point = drawingPoint(event);
    const place = point === null ? null : nearestDestinationTarget(destinations, point);
    hovered = place === null ? null : { from: destinations, place };
  }

  /**
   * Every click on the drawing comes here, and picks at most one target, decided from the state
   * at the moment of the click: with a source picked, the nearest place (or what was clicked)
   * finishes the arrow; otherwise what was clicked starts one. The pick targets have no click
   * handlers of their own, so one click can never both finish an arrow and start the next.
   */
  function onCanvasClick(event: MouseEvent): void {
    if (!interactive) {
      return;
    }
    const placesNow = destinations;
    const point = placesNow === null ? null : drawingPoint(event);
    const nearest =
      placesNow === null || point === null ? null : nearestDestinationTarget(placesNow, point);
    const target = nearest?.target ?? targetUnder(event);
    if (target !== null) {
      hovered = null;
      onPick(target);
    }
  }

  // Pointer and click listeners on the drawing itself (not markup handlers: the drawing is a
  // group, not a control; its controls are the pick targets).
  $effect(() => {
    const element = svgElement;
    if (element === undefined) {
      return undefined;
    }
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    element.addEventListener("click", onCanvasClick);
    return () => {
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      element.removeEventListener("click", onCanvasClick);
    };
  });

  function activate(event: KeyboardEvent, action: () => void): void {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      action();
    }
  }
</script>

<!-- Drawn at the view box's own size (one bond = 56 px); site.css lets it shrink to fit. -->
<svg
  bind:this={svgElement}
  class="mol"
  {viewBox}
  width={drawing.viewBox.width}
  height={drawing.viewBox.height}
  overflow="visible"
  role="group"
  aria-label={CANVAS_DESCRIPTION}
>
  <defs>
    <marker
      id="arrowhead-pair"
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="5.5"
      markerHeight="5.5"
      orient="auto-start-reverse"
      markerUnits="strokeWidth"
    >
      <path
        d="M0,1 L9,5 L0,9 z"
        fill="context-stroke"
        stroke="context-stroke"
        stroke-linejoin="round"
      />
    </marker>
    <marker
      id="arrowhead-fish-hook"
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="5.5"
      markerHeight="5.5"
      orient="auto-start-reverse"
      markerUnits="strokeWidth"
    >
      <path
        d="M0,0.5 L9,5"
        fill="none"
        stroke="context-stroke"
        stroke-width="1.8"
        stroke-linecap="round"
      />
    </marker>
  </defs>

  <g aria-hidden="true">
    {#each drawing.bonds as bond (bond.mapNumbers.join("-"))}
      <g class:faded={bond.isSpectator}>
        {#if bond.bondLines.wedge !== null && bond.bondLines.wedge.style === "dash"}
          {#each bond.bondLines.wedge.hashes as hash, position (position)}
            <line
              class="bond hash"
              x1={hash.start.x}
              y1={hash.start.y}
              x2={hash.end.x}
              y2={hash.end.y}
            />
          {/each}
        {:else if bond.bondLines.wedge !== null}
          <polygon
            class="bond wedge"
            points={bond.bondLines.wedge.corners
              .map((corner) => `${String(corner.x)},${String(corner.y)}`)
              .join(" ")}
          />
        {:else}
          {#each bond.bondLines.lines as line, position (position)}
            <line
              class="bond"
              x1={line.start.x}
              y1={line.start.y}
              x2={line.end.x}
              y2={line.end.y}
            />
          {/each}
        {/if}
      </g>
    {/each}

    {#each drawing.atoms as atom (atom.mapNumber)}
      <g class:faded={atom.isSpectator}>
        <text class="at elem" x={atom.point.x} y={atom.point.y} text-anchor="middle">
          {atom.labelText.element}
        </text>
        {#if atom.hydrogenTextPoint !== null}
          <text
            class="at h"
            x={atom.hydrogenTextPoint.x}
            y={atom.hydrogenTextPoint.y}
            text-anchor={atom.hydrogenTextAnchor}
          >
            {atom.labelText.hydrogenText}
          </text>
        {/if}
        {#if atom.chargePoint !== null}
          <text class="at chg" x={atom.chargePoint.x} y={atom.chargePoint.y} text-anchor="start">
            {atom.labelText.chargeText}
          </text>
        {/if}
      </g>
    {/each}

    {#each drawing.electronDots as dot (`${String(dot.mapNumber)}:${String(dot.angle)}`)}
      {#each dot.dotPoints as dotPoint, position (position)}
        <circle class="lpd" cx={dotPoint.x} cy={dotPoint.y} r={DOT_RADIUS} />
      {/each}
      {#if dot.label !== undefined}
        <g class="dchip">
          <rect x={dot.center.x - 27} y={dot.center.y - 14} width="54" height="28" rx="14" />
          <circle class="lpd" cx={dot.center.x - 15} cy={dot.center.y - 4.5} r={DOT_RADIUS * 1.4} />
          <circle class="lpd" cx={dot.center.x - 15} cy={dot.center.y + 4.5} r={DOT_RADIUS * 1.4} />
          <text class="dlbl" x={dot.center.x + 6} y={dot.center.y} text-anchor="middle">
            {dot.label}
          </text>
        </g>
      {/if}
    {/each}

    {#each drawing.annotations as annotation, position (position)}
      <text class="lbl" x={annotation.point.x} y={annotation.point.y} text-anchor="middle">
        {annotation.text}
      </text>
    {/each}

    {#each arrows as { drawn, arrowClass }, position (position)}
      <path
        class={`arrow ${arrowClass}`}
        d={drawn.pathData}
        marker-end={drawn.electronsMoved === 2
          ? "url(#arrowhead-pair)"
          : "url(#arrowhead-fish-hook)"}
      />
    {/each}
  </g>

  {#if interactive}
    <g>
      {#each drawing.pickTargets as target (target.pickTargetId)}
        <circle
          class="hit"
          class:sel={target.pickTargetId === selectedTargetId}
          cx={target.center.x}
          cy={target.center.y}
          r={target.radius}
          role="button"
          tabindex="0"
          aria-label={target.accessibleName}
          aria-pressed={target.pickTargetId === selectedTargetId}
          data-target-id={target.pickTargetId}
          onkeydown={(event) => {
            activate(event, () => {
              onPick(target);
            });
          }}
        />
      {/each}
      {#each choicePlaces as place (place.target.pickTargetId)}
        {#if place.choiceBadge !== null}
          <g
            class="choice-badge"
            class:lit={preview === place}
            role="button"
            tabindex="0"
            aria-label={place.choiceBadge.accessibleName}
            data-target-id={place.target.pickTargetId}
            onkeydown={(event) => {
              activate(event, () => {
                onPick(place.target);
              });
            }}
          >
            <circle cx={place.choiceBadge.point.x} cy={place.choiceBadge.point.y} r="10" />
            <text
              x={place.choiceBadge.point.x}
              y={place.choiceBadge.point.y}
              text-anchor="middle"
              dominant-baseline="central"
            >
              {place.choiceBadge.badgeText}
            </text>
          </g>
        {/if}
      {/each}
    </g>
  {/if}

  {#if destinations !== null}
    <g aria-hidden="true">
      {#each choicePlaces as place (place.target.pickTargetId)}
        {#each place.options as option, position (position)}
          {#if option.newBondLine !== null}
            <line
              class="new-bond-line"
              class:faint={preview !== place}
              x1={option.newBondLine.start.x}
              y1={option.newBondLine.start.y}
              x2={option.newBondLine.end.x}
              y2={option.newBondLine.end.y}
            />
          {/if}
        {/each}
      {/each}
      {#if preview !== null && preview.choiceBadge === null}
        {#each preview.options as option, position (position)}
          {#if option.newBondLine !== null}
            <line
              class="new-bond-line"
              x1={option.newBondLine.start.x}
              y1={option.newBondLine.start.y}
              x2={option.newBondLine.end.x}
              y2={option.newBondLine.end.y}
            />
          {/if}
        {/each}
      {/if}
      {#if preview !== null}
        {@const [firstOption] = preview.options}
        {#if firstOption !== undefined}
          <!-- A place's options share the source and the atom tapped: one arrow. -->
          <path
            class="arrow preview"
            d={firstOption.preview.pathData}
            marker-end={firstOption.preview.electronsMoved === 2
              ? "url(#arrowhead-pair)"
              : "url(#arrowhead-fish-hook)"}
          />
        {/if}
      {/if}
    </g>
  {/if}

  {@render overlay?.()}
</svg>
