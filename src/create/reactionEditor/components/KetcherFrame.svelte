<script lang="ts">
  // Ketcher (EPAM, Apache-2.0, item 10h), served by Create's own server at /ketcher/, in a frame:
  // it waits for Ketcher to start, loads `structure` (a molfile or SMILES; nothing when empty) and
  // hands its API to `onReady`; until then it says it is loading.
  import type { KetcherApi } from "../model/ketcherApi.js";
  const {
    structure,
    height = "min(640px, 70vh)",
    onReady,
  }: {
    structure: string;
    height?: string;
    onReady: (ketcher: KetcherApi) => void;
  } = $props();

  const KETCHER_ADDRESS = "/ketcher/index.html";
  const WAIT_MILLISECONDS = 200;
  const MOST_WAITS = 150;

  let frame: HTMLIFrameElement | undefined = $state();
  let failure = $state("");
  let ready = $state(false);

  function ketcherOf(): KetcherApi | undefined {
    return (frame?.contentWindow as (Window & { ketcher?: KetcherApi }) | null | undefined)
      ?.ketcher;
  }

  function onFrameLoad(): void {
    let waits = 0;
    const timer = setInterval(() => {
      waits += 1;
      const ketcher = ketcherOf();
      if (ketcher !== undefined) {
        clearInterval(timer);
        const loading =
          structure.trim() === "" ? Promise.resolve() : ketcher.setMolecule(structure);
        loading.then(
          () => {
            ready = true;
            onReady(ketcher);
          },
          (error: unknown) => {
            failure = `Ketcher could not open the structure: ${String(error)}`;
          },
        );
      } else if (waits > MOST_WAITS) {
        clearInterval(timer);
        failure = "Ketcher did not start. Run make ketcher (or check the server's build).";
      }
    }, WAIT_MILLISECONDS);
  }
</script>

<div class="frame-box">
  <iframe
    bind:this={frame}
    title="Ketcher structure editor"
    src={KETCHER_ADDRESS}
    style:height
    onload={onFrameLoad}
  ></iframe>
  {#if !ready && failure === ""}
    <p class="loading small muted" role="status">Loading the structure editor…</p>
  {/if}
</div>
{#if failure !== ""}
  <p class="small bad">{failure}</p>
{/if}

<style>
  .frame-box {
    position: relative;
  }
  .loading {
    position: absolute;
    inset: 0;
    margin: 0;
    display: grid;
    place-items: center;
    background: rgb(255 255 255 / 85%);
    border-radius: 8px;
  }
  iframe {
    width: 100%;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: #fff;
  }
</style>
