<script lang="ts">
  // The Start stage's "Add a molecule" box (docs/SPEC.md §5, "Create", Start; 2026-11-30): as the
  // author types a name, formula or abbreviation, Create's own list is searched
  // (reactionEditing/draft/moleculeSearch.ts); the last suggestion looks the name up online.
  // Arrow keys move through the suggestions, Enter takes the highlighted one; Escape closes the
  // list, and a second Escape clears the box. After a failed lookup the list closes (so its message
  // shows) and the text is selected, so the next name replaces it.
  import {
    COMMON_MOLECULES,
    type CommonMolecule,
  } from "../../reactionEditing/draft/commonMolecules.js";
  import { moleculesMatching } from "../../reactionEditing/draft/moleculeSearch.js";

  const {
    busy,
    onPick,
    onLookUp,
  }: {
    /** An online lookup is running. */
    busy: boolean;
    onPick: (molecule: CommonMolecule) => void;
    /** Look the typed name up online; resolves true if a molecule was added. */
    onLookUp: (name: string) => Promise<boolean>;
  } = $props();

  let query = $state("");
  let highlighted = $state(0);
  let open = $state(false);
  let input: HTMLInputElement | undefined = $state();
  const suggestions = $derived(moleculesMatching(query, COMMON_MOLECULES));
  /** The suggestions, then "look up online" (index suggestions.length). */
  const optionCount = $derived(query.trim() === "" ? 0 : suggestions.length + 1);

  function cleared(): void {
    query = "";
    highlighted = 0;
  }

  function pick(molecule: CommonMolecule): void {
    onPick(molecule);
    cleared();
  }

  function lookUp(): void {
    const name = query;
    void onLookUp(name).then((added) => {
      if (query !== name) {
        return;
      }
      if (added) {
        cleared();
      } else {
        open = false;
        input?.select();
      }
    });
  }

  function choose(index: number): void {
    const molecule = suggestions[index];
    if (molecule !== undefined) {
      pick(molecule);
    } else if (query.trim() !== "") {
      lookUp();
    }
  }

  function onKey(event: KeyboardEvent): void {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      highlighted = optionCount === 0 ? 0 : (highlighted + step + optionCount) % optionCount;
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(highlighted);
    } else if (event.key === "Escape") {
      if (open && optionCount > 0) {
        open = false;
      } else {
        cleared();
      }
    }
  }
</script>

<div class="search">
  <input
    id="start-molecule-search"
    bind:this={input}
    readonly={busy}
    bind:value={query}
    placeholder="Type a name or formula: hydroxide, NaOH, tert-butyl bromide, Br2…"
    autocomplete="off"
    role="combobox"
    aria-expanded={open && optionCount > 0}
    aria-controls="start-molecule-suggestions"
    aria-autocomplete="list"
    oninput={() => {
      highlighted = 0;
      open = true;
    }}
    onfocus={() => {
      open = true;
    }}
    onblur={() => {
      // Let a click on a suggestion land first.
      setTimeout(() => {
        open = false;
      }, 150);
    }}
    onkeydown={onKey}
  />
  {#if open && optionCount > 0}
    <ul id="start-molecule-suggestions" class="suggestions" role="listbox">
      {#each suggestions as molecule, index (index)}
        <li role="option" aria-selected={index === highlighted}>
          <button
            class:active={index === highlighted}
            onmousedown={(event) => {
              event.preventDefault();
              pick(molecule);
            }}
          >
            <span>{molecule.name}</span>
            {#if molecule.note !== undefined}
              <span class="small muted">{molecule.note}</span>
            {:else if molecule.aliases.length > 0}
              <span class="small muted">{molecule.aliases.slice(0, 3).join(", ")}</span>
            {/if}
          </button>
        </li>
      {/each}
      <li role="option" aria-selected={highlighted === suggestions.length}>
        <button
          class:active={highlighted === suggestions.length}
          disabled={busy}
          onmousedown={(event) => {
            event.preventDefault();
            lookUp();
          }}
        >
          <span>{busy ? "Looking up…" : `Look up “${query.trim()}” online`}</span>
          <span class="small muted">PubChem</span>
        </button>
      </li>
    </ul>
  {/if}
</div>

<style>
  .search {
    position: relative;
  }
  .search input {
    width: 100%;
  }
  .suggestions {
    position: absolute;
    left: 0;
    right: 0;
    top: calc(100% + 4px);
    z-index: 20;
    list-style: none;
    margin: 0;
    padding: 4px;
    background: var(--surface);
    border: 1px solid var(--line);
    border-radius: 10px;
    box-shadow: 0 8px 24px rgb(0 0 0 / 12%);
    max-height: 320px;
    overflow: auto;
  }
  .suggestions button {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    width: 100%;
    text-align: left;
    padding: 7px 10px;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: inherit;
    font: inherit;
    cursor: pointer;
  }
  .suggestions button.active,
  .suggestions button:hover {
    background: var(--accent-soft);
  }
</style>
