<script lang="ts">
  // The app-browser bar (SPEC §5, "Keeping progress"; pipeline item 19): in a browser inside
  // another app (learnerSite/model/browserKind.ts), a slim bar from the first page saying progress
  // made here stays here, with Copy link and, on Android, Open in Chrome. Closed, it comes back
  // once, when the first finished view sends FIRST_FINISHED_VIEW_EVENT. Nothing is sent anywhere.
  import { onMount } from "svelte";
  import { browserKindOf, openInChromeAddress } from "../model/browserKind.js";
  import {
    APP_BROWSER_BAR_SHOWN,
    FIRST_FINISHED_VIEW_EVENT,
    appBrowserBarText,
    atFirstFinishedView,
    dismissedBar,
  } from "../model/keepingProgressView.js";

  const {
    userAgent = navigator.userAgent,
    pageAddress = () => window.location.href,
  }: {
    userAgent?: string;
    /** The address to copy or hand to Chrome: the page's, read when used. */
    pageAddress?: () => string;
  } = $props();

  const kind = $derived(browserKindOf(userAgent));
  let barState = $state(APP_BROWSER_BAR_SHOWN);
  let copyMessage: string | null = $state(null);

  onMount(() => {
    const comeBack = (): void => {
      barState = atFirstFinishedView(barState);
    };
    window.addEventListener(FIRST_FINISHED_VIEW_EVENT, comeBack);
    return () => {
      window.removeEventListener(FIRST_FINISHED_VIEW_EVENT, comeBack);
    };
  });

  function copyLink(): void {
    const address = pageAddress();
    const fallback = `Copy this address: ${address}`;
    // Absent outside secure pages, though the DOM types say it is always there.
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (clipboard === undefined) {
      copyMessage = fallback;
      return;
    }
    clipboard.writeText(address).then(
      () => (copyMessage = "Link copied: paste it into your own browser."),
      () => (copyMessage = fallback),
    );
  }
</script>

{#if kind.appBrowserName !== null && barState.isShown}
  <div class="app-browser-bar" role="status">
    <p>{appBrowserBarText(kind.appBrowserName)}</p>
    <div class="row">
      <button class="btn sm" type="button" onclick={copyLink}>Copy link</button>
      {#if kind.isAndroid}
        <a class="btn sm primary" href={openInChromeAddress(pageAddress())}>Open in Chrome</a>
      {/if}
      <button
        class="btn sm close"
        type="button"
        aria-label="Close"
        onclick={() => (barState = dismissedBar(barState))}
      >
        ✕
      </button>
    </div>
    {#if copyMessage !== null}<p class="small">{copyMessage}</p>{/if}
  </div>
{/if}

<style>
  .app-browser-bar {
    background: var(--accent-soft);
    padding: 10px 14px;
    font-size: 0.95rem;
  }
  .app-browser-bar p {
    margin: 0 0 6px;
  }
  .close {
    margin-left: auto;
  }
</style>
