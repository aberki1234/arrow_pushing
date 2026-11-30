<script lang="ts">
  // The Start stage's "What reacts?" as a list of molecules (docs/SPEC.md §5, "Create", Start;
  // 2026-11-30): added by name (Create's own list, else looked up online), from the reaction's
  // name, drawn in Ketcher, or pasted as SMILES. Each is a card that can be renamed, redrawn or
  // removed; the whole start state is drawn below as it will be.
  import type { ChemistryToolkit } from "../../../tooling/chemistryToolkit/chemistryToolkit.js";
  import {
    COMMON_MOLECULES,
    type CommonMolecule,
  } from "../../reactionEditing/draft/commonMolecules.js";
  import { moleculesNamedIn } from "../../reactionEditing/draft/moleculeSearch.js";
  import {
    previewOfPastedSmiles,
    smilesOfDrawing,
    type StartingMaterial,
  } from "../model/draftCreation.js";
  import { lookUpMoleculeName } from "../io/moleculeNameLookup.js";
  import MoleculeSearchBox from "../components/MoleculeSearchBox.svelte";
  import StateThumbnail from "../components/StateThumbnail.svelte";
  import StructureEditorDialog from "../components/StructureEditorDialog.svelte";

  const {
    toolkit,
    title,
    materials,
    problem,
    onChange,
  }: {
    toolkit: ChemistryToolkit;
    /** The reaction's name as typed: molecules it names are offered. */
    title: string;
    materials: readonly StartingMaterial[];
    /** Why the draft cannot be made yet, shown here (empty when none). */
    problem: string;
    onChange: (materials: StartingMaterial[]) => void;
  } = $props();

  const DRAWN = "Drawn molecule";

  let busy = $state(false);
  let message = $state("");
  let note = $state("");
  let pasting = $state(false);
  let pasted = $state("");
  /** The card being redrawn, "new" for a new drawing, or null with the dialog shut. */
  let drawing: StartingMaterial | "new" | null = $state(null);

  const joined = $derived(materials.map((material) => material.smiles).join("."));
  const preview = $derived(previewOfPastedSmiles(joined, toolkit));
  const named = $derived(
    moleculesNamedIn(title, COMMON_MOLECULES).filter(
      (molecule) => !materials.some((material) => material.smiles === molecule.smiles),
    ),
  );

  const nextKey = (): number => Math.max(0, ...materials.map((material) => material.key)) + 1;

  function add(molecule: Pick<CommonMolecule, "name" | "smiles" | "standsFor">): boolean {
    const check = previewOfPastedSmiles(molecule.smiles, toolkit);
    if (check.outcome !== "drawn") {
      message = check.outcome === "refused" ? check.reason : "";
      return false;
    }
    const again = materials.some((material) => material.smiles === molecule.smiles);
    note = again ? `Added a second ${molecule.name}; remove it with ✕ if that was a slip.` : "";
    message = "";
    const name =
      molecule.standsFor === undefined
        ? molecule.name
        : `${molecule.name} (for ${molecule.standsFor})`;
    onChange([...materials, { key: nextKey(), name, smiles: molecule.smiles }]);
    return true;
  }

  async function lookUp(name: string): Promise<boolean> {
    if (name.trim() === "") {
      return false;
    }
    busy = true;
    const found = await lookUpMoleculeName(name);
    busy = false;
    if (found.outcome === "not found") {
      message = found.reason;
      return false;
    }
    return add(found.molecule);
  }

  function addPasted(): void {
    const smiles = pasted.trim();
    if (smiles !== "" && add({ name: smiles, smiles })) {
      pasted = "";
      pasting = false;
    }
  }

  function saveDrawing(molfile: string): void {
    const smiles = smilesOfDrawing(molfile, toolkit);
    if (smiles === undefined) {
      message = "Nothing was drawn, or the drawing could not be read.";
    } else if (drawing === "new" || drawing === null) {
      const numbers = materials.map((material) =>
        Number(/^Drawn molecule (\d+)$/.exec(material.name)?.[1] ?? 0),
      );
      add({ name: `${DRAWN} ${String(Math.max(0, ...numbers) + 1)}`, smiles });
    } else {
      const redrawn = drawing;
      onChange(
        materials.map((material) =>
          material.key === redrawn.key ? { ...material, smiles } : material,
        ),
      );
    }
    drawing = null;
  }

  function renamed(key: number, name: string): void {
    onChange(
      materials.map((material) =>
        material.key === key && name.trim() !== "" ? { ...material, name: name.trim() } : material,
      ),
    );
  }

  function removed(key: number): void {
    note = "";
    onChange(materials.filter((material) => material.key !== key));
  }
</script>

{#if named.length > 0}
  <div class="row small named" aria-label="Molecules in the name">
    <span class="muted">In the name:</span>
    {#each named as molecule, index (index)}
      <button class="chip" title={molecule.note ?? molecule.smiles} onclick={() => add(molecule)}>
        + {molecule.name}
      </button>
    {/each}
  </div>
{/if}

{#if materials.length > 0}
  <ul class="cards" aria-label="Starting materials">
    {#each materials as material (material.key)}
      {@const thumbnail = previewOfPastedSmiles(material.smiles, toolkit)}
      <li class="card flat molecule">
        <div class="thumb">
          {#if thumbnail.outcome === "drawn"}<StateThumbnail drawing={thumbnail.drawing} />{/if}
          <span class="corner">
            <button
              class="btn sm ghost"
              title="Redraw in the structure editor"
              aria-label={`Redraw ${material.name}`}
              onclick={() => {
                drawing = material;
              }}
            >
              ✎
            </button>
            <button
              class="btn sm ghost"
              title="Remove"
              aria-label={`Remove ${material.name}`}
              onclick={() => {
                removed(material.key);
              }}
            >
              ✕
            </button>
          </span>
        </div>
        <input
          class="name"
          aria-label="Name of this molecule"
          title={`${material.name}: click to rename`}
          value={material.name}
          onchange={(event) => {
            renamed(material.key, event.currentTarget.value);
          }}
        />
      </li>
    {/each}
  </ul>
{/if}

<MoleculeSearchBox
  {busy}
  onPick={(molecule: CommonMolecule) => void add(molecule)}
  onLookUp={lookUp}
/>

<div class="row small mt-sm">
  <span class="muted">or</span>
  <button
    class="btn sm"
    onclick={() => {
      drawing = "new";
    }}
  >
    ✏ Draw a molecule
  </button>
  <button
    class="btn sm ghost"
    aria-expanded={pasting}
    onclick={() => {
      pasting = !pasting;
    }}
  >
    Paste SMILES
  </button>
</div>
{#if pasting}
  <div class="row mt-sm">
    <input
      class="mono grow"
      aria-label="SMILES"
      bind:value={pasted}
      placeholder="e.g. CC(C)(C)Br"
      onkeydown={(event) => {
        if (event.key === "Enter") {
          addPasted();
        }
      }}
    />
    <button class="btn sm" onclick={addPasted}>Add</button>
  </div>
{/if}

{#if message !== "" || (problem !== "" && materials.length === 0)}
  <p class="small message bad" role="status">{message !== "" ? message : problem}</p>
{:else if note !== ""}
  <p class="small muted" role="status">{note}</p>
{/if}

{#if materials.length > 1 && preview.outcome === "drawn"}
  <p class="small muted mt-sm">Together, as the first state:</p>
  <div class="card flat preview"><StateThumbnail drawing={preview.drawing} /></div>
{/if}

{#if drawing !== null}
  <StructureEditorDialog
    molfile={drawing === "new" ? "" : (toolkit.laidOutMolblock(drawing.smiles) ?? "")}
    canChangeBonds={true}
    heading={drawing === "new" ? "Draw a molecule" : `Redraw ${drawing.name}`}
    hint="Charges and lone pairs come from the drawing; you can tidy the layout later."
    saveLabel={drawing === "new" ? "Add it" : "Save"}
    onSave={saveDrawing}
    onCancel={() => {
      drawing = null;
    }}
  />
{/if}

<style>
  .named {
    margin: 6px 0 2px;
    flex-wrap: wrap;
    gap: 6px;
  }
  .cards {
    list-style: none;
    padding: 0;
    margin: 6px 0 10px;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
    gap: 8px;
  }
  .molecule {
    padding: 6px 8px;
  }
  .thumb {
    position: relative;
    height: 90px;
    margin-top: 22px;
    display: grid;
    place-items: center;
  }
  .corner {
    position: absolute;
    top: -24px;
    right: -4px;
    display: flex;
    gap: 2px;
  }
  .thumb :global(svg) {
    max-height: 90px;
  }
  .name {
    width: 100%;
    margin-top: 4px;
    border: 1px solid transparent;
    background: transparent;
    font-size: 0.85rem;
    padding: 2px 4px;
    text-overflow: ellipsis;
  }
  .name:hover,
  .name:focus {
    border-color: var(--line);
    background: var(--surface);
  }
  .mt-sm {
    margin-top: 8px;
  }
  .grow {
    flex: 1;
  }
</style>
