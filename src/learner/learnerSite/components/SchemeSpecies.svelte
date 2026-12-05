<script lang="ts">
  // The species of a drawn state, with "+" between them (decided 2026-11-26, item 11): the cards'
  // scheme (ReactionScheme.svelte) and Master's route map draw structures with it.
  import {
    SCHEME_FONT_SIZE,
    SCHEME_LINE_WIDTH,
    SCRIPT_SIZE,
    type SchemeDrawing,
    type TextRun,
    textRunShifts,
  } from "../../../drawing/moleculeDrawing/scheme/schemeDrawing.js";

  const { drawing, structureScale = 1 }: { drawing: SchemeDrawing; structureScale?: number } =
    $props();

  function scriptSize(run: TextRun): string | undefined {
    return run.position === "normal" ? undefined : `${String(SCRIPT_SIZE * 100)}%`;
  }
</script>

{#each drawing.species as species, position (position)}
  {#if position > 0}<span class="scheme-plus">+</span>{/if}
  {@const box = species.viewBox}
  <svg
    class="scheme-species"
    viewBox={`${String(box.minX)} ${String(box.minY)} ${String(box.width)} ${String(box.height)}`}
    width={box.width * structureScale}
    height={box.height * structureScale}
    aria-hidden="true"
  >
    <g stroke-width={SCHEME_LINE_WIDTH}>
      {#each species.lines as line, linePosition (linePosition)}
        <line x1={line.start.x} y1={line.start.y} x2={line.end.x} y2={line.end.y} />
      {/each}
      {#each species.wedges as wedge, wedgePosition (wedgePosition)}
        {#if wedge.style === "wedge"}
          <polygon
            class="scheme-wedge"
            points={wedge.corners
              .map((corner) => `${String(corner.x)},${String(corner.y)}`)
              .join(" ")}
          />
        {:else}
          {#each wedge.hashes as hash, hashPosition (hashPosition)}
            <line x1={hash.start.x} y1={hash.start.y} x2={hash.end.x} y2={hash.end.y} />
          {/each}
        {/if}
      {/each}
    </g>
    {#each species.labels as label, labelPosition (labelPosition)}
      {@const shifts = textRunShifts(label.runs)}
      <text x={label.x} y={label.baselineY} font-size={SCHEME_FONT_SIZE}>
        {#each label.runs as run, runPosition (runPosition)}<tspan
            font-size={scriptSize(run)}
            dy={(shifts[runPosition] ?? 0) * SCHEME_FONT_SIZE}
          >
            {run.text}
          </tspan>{/each}
      </text>
    {/each}
  </svg>
{/each}
