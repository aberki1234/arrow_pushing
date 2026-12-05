<script lang="ts">
  // A line of conditions or a label with its sub- and superscripts (H₂O, CH₂Cl₂, ⁻78 °C written as
  // the scheme writes them): the cards' scheme and Master's route map.
  import { textRuns } from "../../../drawing/moleculeDrawing/scheme/schemeDrawing.js";

  const { text }: { text: string } = $props();
</script>

{#each textRuns(text) as run, position (position)}
  {#if run.position === "subscript"}<sub>
      {run.text}
    </sub>{:else if run.position === "superscript"}<sup>{run.text}</sup>{:else}{run.text}{/if}
{/each}
