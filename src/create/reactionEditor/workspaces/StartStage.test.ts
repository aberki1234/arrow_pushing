// @vitest-environment jsdom
/**
 * Tests for StartStage.svelte with StartingMaterialsList.svelte (2026-11-30): the starting
 * materials are added by name, from the reaction's name or as SMILES, never by typing SMILES alone,
 * and what is missing is said where it is missing.
 */
import { fireEvent, render, screen } from "@testing-library/svelte";
import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  type ChemistryToolkit,
  loadChemistryToolkit,
} from "../../../tooling/chemistryToolkit/chemistryToolkit.js";
import type { DraftStart } from "../model/draftCreation.js";
import { exampleReaction } from "../../../testSupport/reactionEdits.js";
import StartStage from "./StartStage.svelte";

let toolkit: ChemistryToolkit;

beforeAll(async () => {
  toolkit = await loadChemistryToolkit();
});

function renderedStart(): { created: DraftStart[] } {
  const created: DraftStart[] = [];
  render(StartStage, {
    props: {
      toolkit,
      document: null,
      apply: vi.fn(),
      onCreate: (fields: DraftStart) => created.push(fields),
      onNext: vi.fn(),
    },
  });
  return { created };
}

async function named(title: string): Promise<void> {
  await fireEvent.input(screen.getByLabelText(/What is this reaction called/), {
    target: { value: title },
  });
}

describe("StartStage adding molecules", () => {
  it("offers the molecules the reaction's name mentions, one click each", async () => {
    const { created } = renderedStart();
    await named("SN2 of bromomethane with hydroxide");
    await fireEvent.click(screen.getByRole("button", { name: "+ bromomethane" }));
    await fireEvent.click(screen.getByRole("button", { name: "+ hydroxide" }));
    expect(screen.queryByRole("button", { name: "+ hydroxide" })).toBeNull();
    await fireEvent.click(screen.getByRole("button", { name: "Push the arrows →" }));
    expect(created).toEqual([
      {
        title: "SN2 of bromomethane with hydroxide",
        pastedSmiles: "CBr.[OH-]",
        conditionsLabel: "",
      },
    ]);
  });

  it("adds the highlighted suggestion when Enter is pressed in the search box", async () => {
    const { created } = renderedStart();
    await named("E1");
    const search = screen.getByRole("combobox");
    await fireEvent.input(search, { target: { value: "tbubr" } });
    await fireEvent.keyDown(search, { key: "Enter" });
    expect((search as HTMLInputElement).value).toBe("");
    expect(screen.getByLabelText("Name of this molecule")).toHaveProperty(
      "value",
      "2-bromo-2-methylpropane",
    );
    await fireEvent.click(screen.getByRole("button", { name: "Push the arrows →" }));
    expect(created[0]?.pastedSmiles).toBe("CC(C)(C)Br");
  });
});

describe("StartStage cards and messages", () => {
  it("names on its card what a stand-in replaces", async () => {
    renderedStart();
    await named("Bromination with FeBr3");
    await fireEvent.click(screen.getByRole("button", { name: "+ aluminium bromide" }));
    expect(screen.getByLabelText("Name of this molecule")).toHaveProperty(
      "value",
      "aluminium bromide (for FeBr₃)",
    );
  });

  it("removes a molecule with its ✕ and offers its chip again", async () => {
    renderedStart();
    await named("SN2 of bromomethane");
    await fireEvent.click(screen.getByRole("button", { name: "+ bromomethane" }));
    await fireEvent.click(screen.getByRole("button", { name: "Remove bromomethane" }));
    expect(screen.getByRole("button", { name: "+ bromomethane" })).toBeTruthy();
  });

  it("says what is missing beside the field, and does not make the draft", async () => {
    const { created } = renderedStart();
    await fireEvent.click(screen.getByRole("button", { name: "Push the arrows →" }));
    expect(screen.getByText("Give the reaction a name first.")).toBeTruthy();
    expect(screen.getByText("Add the molecules that react.")).toBeTruthy();
    expect(created).toEqual([]);
  });
});

describe("StartStage on an existing draft", () => {
  it("edits the acid and base the proton transfers use, under the conditions", async () => {
    const apply = vi.fn();
    render(StartStage, {
      props: {
        toolkit,
        document: exampleReaction("aldol-addition-base.json"),
        apply,
        onCreate: vi.fn(),
        onNext: vi.fn(),
      },
    });
    const acid = screen.getByLabelText<HTMLInputElement>(/Acid for proton transfers/);
    expect(acid.value).toBe("H₂O");
    expect(screen.getByLabelText<HTMLInputElement>(/Base for proton transfers/).value).toBe("HO⁻");
    await fireEvent.change(acid, { target: { value: "H₃O⁺" } });
    expect(apply).toHaveBeenCalledWith(
      expect.objectContaining({
        outcome: "edited",
        document: expect.objectContaining({ acidLabel: "H₃O⁺" }) as unknown,
      }),
    );
  });
});
