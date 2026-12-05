<script lang="ts">
  // Create's Start stage (docs/SPEC.md §5, "Create", stage 1): only the reaction's name, the
  // starting materials (by name, drawn or as SMILES: StartingMaterialsList) and optional
  // conditions. Before the draft exists this makes it; after, it edits the name and conditions.
  import type { ChemistryToolkit } from "../../../tooling/chemistryToolkit/chemistryToolkit.js";
  import { setReactionField } from "../../reactionEditing/draft/fieldEdits.js";
  import type { ReactionDocument } from "../../reactionEditing/draft/reactionDraft.js";
  import type { DraftStart, StartingMaterial } from "../model/draftCreation.js";
  import StartingMaterialsList from "./StartingMaterialsList.svelte";
  import { draftDrawing } from "../model/editorView.js";
  import StateThumbnail from "../components/StateThumbnail.svelte";

  type Edit = ReturnType<typeof setReactionField>;
  /** The acid and base the proton transfers use: field, label, placeholder. */
  const ACID_BASE_FIELDS = [
    ["acidLabel", "Acid", "e.g. Et₃NH⁺"],
    ["baseLabel", "Base", "e.g. NH₃"],
  ] as const;

  const {
    toolkit,
    document,
    apply,
    onCreate,
    onNext,
  }: {
    toolkit: ChemistryToolkit | null;
    /** The draft, once it exists; null on a new mechanism. */
    document: ReactionDocument | null;
    apply: (edit: Edit) => void;
    onCreate: (fields: DraftStart) => void;
    onNext: () => void;
  } = $props();

  let title = $state("");
  let conditionsLabel = $state("");
  let materials: StartingMaterial[] = $state([]);
  /** Set by the first press of "Push the arrows": then what is missing is shown in place. */
  let attempted = $state(false);
  const nameProblem = $derived(
    attempted && title.trim() === "" ? "Give the reaction a name first." : "",
  );
  const materialsProblem = $derived(
    attempted && materials.length === 0 ? "Add the molecules that react." : "",
  );

  function create(): void {
    attempted = true;
    if (title.trim() === "" || materials.length === 0) {
      return;
    }
    const pastedSmiles = materials.map((material) => material.smiles).join(".");
    onCreate({ title, pastedSmiles, conditionsLabel });
  }
  const startDrawing = $derived(
    document === null ? null : draftDrawing(document, String(document.startStateId)).drawing,
  );
  const textOf = (key: string): string =>
    document !== null && typeof document[key] === "string" ? document[key] : "";
</script>

<section class="card narrow mt" aria-label="Start">
  {#if document === null}
    <label class="f" for="start-name">What is this reaction called?</label>
    <input
      id="start-name"
      bind:value={title}
      placeholder="e.g. SN2 of bromomethane with hydroxide"
      aria-invalid={nameProblem !== ""}
    />
    {#if nameProblem !== ""}
      <p class="small message bad" role="status">{nameProblem}</p>
    {/if}
    <p class="f" id="start-what-reacts">What reacts?</p>
    {#if toolkit === null}
      <p class="small muted">Loading the chemistry toolkit…</p>
    {:else}
      <StartingMaterialsList
        {toolkit}
        {title}
        {materials}
        problem={materialsProblem}
        onChange={(changed: StartingMaterial[]) => {
          materials = changed;
        }}
      />
    {/if}
    <label class="f" for="start-conditions">
      Conditions over the arrow <span class="optional">optional</span>
    </label>
    <input id="start-conditions" bind:value={conditionsLabel} placeholder="e.g. NaOH, EtOH/H₂O" />
    <div class="row spread mt">
      <span class="small muted">That's all for now. Type, difficulty and teaching come later.</span>
      <button class="btn primary" disabled={toolkit === null} onclick={create}>
        Push the arrows →
      </button>
    </div>
  {:else}
    <label class="f" for="start-name">What is this reaction called?</label>
    <input
      id="start-name"
      data-field="title"
      value={textOf("title")}
      onchange={(event) => {
        apply(setReactionField(document, "title", event.currentTarget.value));
      }}
    />
    <p class="small muted">Saved as {String(document.reactionSlug)}.</p>
    <p class="f">What reacts</p>
    {#if startDrawing !== null}
      <div class="card flat preview"><StateThumbnail drawing={startDrawing} /></div>
    {/if}
    <p class="small muted">
      To change the molecules, use ⋯ More → Edit as SMILES on the Mechanism stage.
    </p>
    <label class="f" for="start-conditions">
      Conditions over the arrow <span class="optional">optional</span>
    </label>
    <input
      id="start-conditions"
      data-field="conditionsLabel"
      value={textOf("conditionsLabel")}
      onchange={(event) => {
        apply(setReactionField(document, "conditionsLabel", event.currentTarget.value));
      }}
    />
    <div class="row acid-base">
      {#each ACID_BASE_FIELDS as [field, name, example] (field)}
        <div>
          <label class="f" for="start-{field}">
            {name} for proton transfers <span class="optional">optional</span>
          </label>
          <input
            id="start-{field}"
            data-field={field}
            value={textOf(field)}
            placeholder={example}
            onchange={(event) => {
              apply(setReactionField(document, field, event.currentTarget.value));
            }}
          />
        </div>
      {/each}
    </div>
    <p class="small muted">
      Name them when several species in the flask could do the job; the step screen shows them under
      the conditions.
    </p>
    <div class="row spread mt">
      <span></span>
      <button class="btn primary" onclick={onNext}>Push the arrows →</button>
    </div>
  {/if}
</section>
