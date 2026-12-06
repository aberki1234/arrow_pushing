<script lang="ts">
  // The top bar, the same on the learner site and on Create (siteNavigation.ts): the brand,
  // Home · Daily · Learn · Practice · Progress · Create, and a light/dark theme switch remembered
  // for both sites (sharedTheme.ts). Create passes onCurrentTab, so that its own tab
  // goes back to Your mechanisms without reloading the page, and onSignOut while someone is
  // signed in, for a Sign out button beside Theme, with Your account (onYourAccount) just before
  // it. About (the source code, licences and credits)
  // sits just left of Theme. The learner site passes onFeedback for a Feedback button just left of
  // About (docs/SPEC.md §5, "Feedback form").
  import { saveTheme } from "../io/sharedTheme.js";
  import { brandMarkGeometry } from "../model/brandMark.js";
  import type { NavigationTab, NavigationTabName } from "../model/siteNavigation.js";

  const {
    tabs,
    about,
    currentTab,
    brandHref,
    onCurrentTab,
    onSignOut,
    onYourAccount,
    onFeedback,
  }: {
    tabs: readonly NavigationTab[];
    /** The About link (siteNavigation.ts aboutLink). */
    about: NavigationTab;
    currentTab: NavigationTabName | null;
    /** Where the brand goes: the learner site's home. */
    brandHref: string;
    onCurrentTab?: (() => void) | undefined;
    /** Create, while someone is signed in: end the session. */
    onSignOut?: (() => void) | undefined;
    /** Create, while someone is signed in: open Your account (deleting the account). */
    onYourAccount?: (() => void) | undefined;
    /** The learner site, when it can send learner reports: open the feedback form. */
    onFeedback?: (() => void) | undefined;
  } = $props();

  const mark = brandMarkGeometry();
  // On a phone (site.css, 760 px or less) the links fold into a ☰ menu under the bar, so the bar
  // is one row; on a wider screen the menu button is hidden and the links sit in the bar.
  let menuOpen = $state(false);

  function closeMenu(): void {
    menuOpen = false;
  }

  function onWindowKey(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      closeMenu();
    }
  }

  function toggleTheme(): void {
    const root = document.documentElement;
    const chosen = root.dataset["theme"];
    const isDark =
      chosen === "dark" ||
      (chosen === undefined && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const theme = isDark ? "light" : "dark";
    root.dataset["theme"] = theme;
    saveTheme(theme);
  }

  function followTab(event: MouseEvent, tab: NavigationTab): void {
    closeMenu();
    if (tab.tabName === currentTab && onCurrentTab !== undefined) {
      event.preventDefault();
      onCurrentTab();
    }
  }
</script>

<svelte:window onkeydown={onWindowKey} />

<nav class="nav" aria-label="Site">
  <div class="nav-in">
    <a class="brand" href={brandHref}>
      <!-- The brand mark (brandMark.ts), in theme colours; icons/favicon.svg draws the same. -->
      <svg viewBox="0 0 {mark.viewBoxSide} {mark.viewBoxSide}" aria-hidden="true">
        <rect
          width={mark.viewBoxSide}
          height={mark.viewBoxSide}
          rx={mark.tileCornerRadius}
          fill="var(--accent)"
        />
        <path
          d={mark.arrowShaftPath}
          fill="none"
          stroke="var(--accent-ink)"
          stroke-width={mark.arrowShaftWidth}
          stroke-linecap="round"
        />
        <polygon
          points={mark.arrowheadPoints}
          fill="var(--accent-ink)"
          stroke="var(--accent-ink)"
          stroke-linejoin="round"
        />
      </svg>
      ArrowPush
    </a>
    <button
      class="iconbtn menu-button"
      type="button"
      aria-label="Menu"
      aria-expanded={menuOpen}
      aria-controls="site-menu"
      onclick={() => {
        menuOpen = !menuOpen;
      }}
    >
      {menuOpen ? "✕" : "☰"}
    </button>
    <div class="nav-links" class:open={menuOpen} id="site-menu">
      {#each tabs as tab (tab.tabName)}
        <a
          class="tab"
          href={tab.href}
          aria-current={currentTab === tab.tabName ? "page" : undefined}
          onclick={(event: MouseEvent) => {
            followTab(event, tab);
          }}
        >
          {tab.label}
          {#if tab.newLabel === true}<span class="tab-new">New</span>{/if}
        </a>
      {/each}
      <span class="spacer"></span>
      {#if onYourAccount !== undefined}
        <button
          class="iconbtn"
          type="button"
          onclick={() => {
            closeMenu();
            onYourAccount();
          }}
        >
          Your account
        </button>
      {/if}
      {#if onSignOut !== undefined}
        <button class="iconbtn" type="button" onclick={onSignOut}>Sign out</button>
      {/if}
      {#if onFeedback !== undefined}
        <button
          class="iconbtn"
          type="button"
          onclick={() => {
            closeMenu();
            onFeedback();
          }}
        >
          Feedback
        </button>
      {/if}
      <a
        class="tab"
        href={about.href}
        aria-current={currentTab === about.tabName ? "page" : undefined}
        onclick={closeMenu}
      >
        {about.label}
      </a>
      <button
        class="iconbtn"
        type="button"
        onclick={() => {
          toggleTheme();
          closeMenu();
        }}
        aria-label="Switch between light and dark theme"
      >
        ◐ Theme
      </button>
    </div>
  </div>
</nav>
