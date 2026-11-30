<script lang="ts">
  // Create's structure editor (item 10h): Ketcher in a dialog (KetcherFrame). It opens on the
  // selected state's molfile (structureExchange.stateToMolfile) and hands back its molfile on
  // Save; what may change is decided by structureExchange.saveStructureFromEditor. The Start stage
  // opens it empty, or on one molecule, to draw a starting material.
  import type { KetcherApi } from "../model/ketcherApi.js";
  import KetcherFrame from "./KetcherFrame.svelte";

  const {
    molfile,
    canChangeBonds,
    heading = "Edit structure",
    hint,
    saveLabel = "Save",
    onSave,
    onCancel,
  }: {
    molfile: string;
    /** The start state: any change; a later state: layout and wedges only. */
    canChangeBonds: boolean;
    heading?: string;
    hint?: string;
    saveLabel?: string;
    onSave: (molfile: string) => void;
    onCancel: () => void;
  } = $props();

  let ketcher: KetcherApi | null = $state.raw(null);

  async function save(): Promise<void> {
    if (ketcher !== null) {
      onSave(await ketcher.getMolfile("v2000"));
    }
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      onCancel();
    }
  }
</script>

<svelte:window onkeydown={onKey} />

<div class="structure-backdrop">
  <div class="structure-dialog card" role="dialog" aria-modal="true" aria-label={heading}>
    <div class="row spread">
      <h3>{heading}</h3>
      <span class="small muted">
        {hint ??
          (canChangeBonds
            ? "Start state: change anything."
            : "Bonds come from the arrows here: move atoms and set wedges and dashes.")}
      </span>
    </div>
    <KetcherFrame
      structure={molfile}
      onReady={(loaded: KetcherApi) => {
        ketcher = loaded;
      }}
    />
    <div class="row mt">
      <button class="btn primary" disabled={ketcher === null} onclick={() => void save()}>
        {saveLabel}
      </button>
      <button class="btn" onclick={onCancel}>Cancel</button>
      <span class="small muted">Ketcher by EPAM (Apache-2.0)</span>
    </div>
  </div>
</div>

<style>
  .structure-backdrop {
    position: fixed;
    inset: 0;
    background: rgb(0 0 0 / 35%);
    display: grid;
    place-items: center;
    z-index: 50;
  }
  .structure-dialog {
    width: min(1100px, 94vw);
  }
  @media (max-width: 640px) {
    .structure-dialog {
      width: 100vw;
      height: 100dvh;
      border-radius: 0;
      overflow: auto;
    }
  }
</style>
