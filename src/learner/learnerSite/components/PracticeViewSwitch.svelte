<script lang="ts">
  // Practice's two views (SPEC §5, "Decks"): All reactions (the library) and My decks.
  const { current, deckCount }: { current: "library" | "decks"; deckCount: number } = $props();
</script>

<nav class="tabs view-switch" aria-label="Practice view">
  <a href="#/practice" aria-current={current === "library" ? "page" : undefined}>All reactions</a>
  <a href="#/practice/decks" aria-current={current === "decks" ? "page" : undefined}>
    My decks{#if deckCount > 0}<span class="muted small"> ({deckCount})</span>{/if}
  </a>
</nav>
