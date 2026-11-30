<script lang="ts">
  // The Share button (SPEC §5, "Share button"): copies the link to the clipboard and says "Link
  // copied" for a moment. Where the clipboard is missing or refused (an old browser, an in-app
  // view), it shows the link in a selected read-only box to copy by hand.
  import { shareAddressOf } from "../model/shareLink.js";

  const { shareHash }: { shareHash: string } = $props();

  const COPIED_MESSAGE_MILLISECONDS = 2500;
  let copied = $state(false);
  let manualLink: string | null = $state(null);
  let copiedTimer: ReturnType<typeof setTimeout> | undefined;

  function selectOnMount(input: HTMLInputElement): void {
    input.focus();
    input.select();
  }

  async function share(): Promise<void> {
    const address = shareAddressOf(window.location.href, shareHash);
    try {
      // Not every browser has a clipboard here, whatever the types say.
      const clipboard = navigator.clipboard as Clipboard | undefined;
      if (clipboard === undefined) {
        throw new Error("no clipboard");
      }
      await clipboard.writeText(address);
      manualLink = null;
      copied = true;
      clearTimeout(copiedTimer);
      copiedTimer = setTimeout(() => {
        copied = false;
      }, COPIED_MESSAGE_MILLISECONDS);
    } catch {
      copied = false;
      manualLink = address;
    }
  }
</script>

<span class="share">
  <span class="small share-copied" aria-live="polite">{copied ? "Link copied" : ""}</span>
  <button class="btn sm" type="button" onclick={() => void share()}>
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
      <!-- Two chain links. -->
      <path
        d={"M6.5 9.5l3-3M7 4.5l1.3-1.3a2.5 2.5 0 013.5 3.5L10.5 8" +
          "M9 11.5l-1.3 1.3a2.5 2.5 0 01-3.5-3.5L5.5 8"}
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
        stroke-linecap="round"
      />
    </svg>
    Share
  </button>
  {#if manualLink !== null}
    <label class="small muted share-manual">
      Copy this link:
      <input type="text" readonly value={manualLink} aria-label="Link to share" use:selectOnMount />
    </label>
  {/if}
</span>

<style>
  .share {
    display: inline-flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 8px;
    min-width: 0;
  }
  /* Accent text and border, so it stands out from the grey step buttons without competing with
     Check. */
  .share button {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: var(--accent);
    border-color: var(--accent);
    font-weight: 600;
  }
  .share-copied {
    color: var(--good);
    font-weight: 600;
  }
  .share-copied:empty {
    display: none;
  }
  .share-manual {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    flex-basis: 100%;
    min-width: 0;
  }
  .share-manual input {
    flex: 1 1 14em;
    min-width: 0;
    font: inherit;
    padding: 4px 8px;
    border: 1px solid var(--line);
    border-radius: 8px;
    background: var(--surface);
    color: var(--ink);
  }
</style>
