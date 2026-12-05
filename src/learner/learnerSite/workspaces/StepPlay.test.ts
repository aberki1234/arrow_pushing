// @vitest-environment jsdom
/**
 * A few component tests for the step screen (decided 2026-11-25: logic is tested in the pure
 * modules; these check the wiring): drawing arrows with the keyboard alone, checking, the
 * feedback panel, moving on, and Escape. Layout is checked by eye in a browser, not here.
 */
import { fireEvent, render, screen, within } from "@testing-library/svelte";
import { beforeAll, expect, test, vi } from "vitest";
import type { ComponentProps } from "svelte";
import type { StepSession } from "../../stepSession/stepSession.js";
import { startStepSession } from "../../stepSession/stepSession.js";
import { exampleSessionReaction } from "../../../testSupport/exampleSessions.js";
import { exampleReactionFile } from "../../../testSupport/exampleReactionFiles.js";
import { readSessionReaction } from "../../stepSession/sessionReaction.js";
import StepPlay from "./StepPlay.svelte";

beforeAll(() => {
  // jsdom has neither matchMedia nor the Web Animations API: answer as a learner who prefers
  // reduced motion, so the cross-fade between states has no animation to run.
  window.matchMedia = (query: string): MediaQueryList =>
    ({
      matches: query.includes("prefers-reduced-motion"),
      media: query,
      addEventListener: () => undefined,
    }) as unknown as MediaQueryList;
});

/** Render the screen; every update re-renders it with the new session, as StepScreen does. */
function renderSn2(): void {
  renderReaction("sn2-hydroxide-bromomethane");
}

function renderReaction(reactionSlug: string): void {
  let session: StepSession = startStepSession(exampleSessionReaction(reactionSlug));
  const rendered = render(StepPlay, {
    props: {
      session,
      update: (next: StepSession) => {
        session = next;
        void rendered.rerender({ session });
      },
      heading: "SN2 substitution",
      subtitle: "",
    },
  });
}

async function pressEnterOn(accessibleName: string): Promise<void> {
  const [target] = screen.getAllByRole("button", { name: accessibleName });
  if (target === undefined) {
    throw new Error(`no pick target named ${accessibleName}`);
  }
  target.focus();
  await fireEvent.keyDown(target, { key: "Enter" });
}

test("arrows drawn with the keyboard alone are listed, checked and explained", async () => {
  renderSn2();
  await pressEnterOn("lone pair on O1");
  await pressEnterOn("C2");
  await pressEnterOn("bond C2–Br3");
  await pressEnterOn("Br3");
  const arrowList = screen.getByRole("list", { name: "Your arrows" });
  expect(arrowList.textContent).toContain("lone pair on O1 → new bond O1–C2");
  expect(arrowList.textContent).toContain("bond C2–Br3 → lone pair on Br3");
  await fireEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(screen.getByRole("status").textContent).toContain("Correct");
  await fireEvent.click(screen.getByRole("button", { name: "Next step →" }));
  expect(screen.getByRole("status").textContent).toContain("Mechanism complete");
});

test("the step buttons and the result of a check sit together in the step action bar", async () => {
  // Issue #30: on a phone this bar is pinned to the bottom of the screen (site.css), so Undo,
  // Check and the result stay beside the drawing. Here only the grouping is checked.
  renderSn2();
  const actionBar = (): HTMLElement => screen.getByRole("region", { name: "Step actions" });
  for (const buttonName of ["↶ Undo", "Clear", "Check"]) {
    expect(within(actionBar()).getByRole("button", { name: buttonName })).toBeTruthy();
  }
  expect(actionBar().textContent).not.toContain("Ready");
  await pressEnterOn("lone pair on O1");
  await pressEnterOn("Br3");
  await fireEvent.click(within(actionBar()).getByRole("button", { name: "Check" }));
  expect(actionBar().textContent).toContain(
    screen.getByRole("status").querySelector("h3")?.textContent,
  );
  await fireEvent.click(within(actionBar()).getByRole("button", { name: "Clear" }));
  await pressEnterOn("lone pair on O1");
  await pressEnterOn("C2");
  await pressEnterOn("bond C2–Br3");
  await pressEnterOn("Br3");
  await fireEvent.click(within(actionBar()).getByRole("button", { name: "Check" }));
  expect(actionBar().textContent).toContain("Correct");
  expect(within(actionBar()).getByRole("button", { name: "Next step →" })).toBeTruthy();
});

test("the reaction is drawn above the canvas: structures, the conditions on the arrow, a ?", () => {
  // Item 6, conditions shown prominently (variant A of its prototype): no small grey line.
  renderSn2();
  const scheme = screen.getByRole("figure", { name: "The reaction" });
  expect(scheme.querySelectorAll("svg.scheme-species").length).toBeGreaterThan(0);
  expect(scheme.querySelector(".scheme-above")?.textContent).toBe("NaOH");
  expect(scheme.querySelector(".scheme-below")?.textContent).toBe("EtOH/H2O, 25 °C");
  expect(within(scheme).getByLabelText("Product hidden").textContent.trim()).toBe("?");
  expect(document.body.textContent).not.toContain("Conditions:");
});

test("the acid and base a reaction names are shown under its scheme, on every step", () => {
  renderReaction("aldol-addition-base");
  const scheme = screen.getByRole("figure", { name: "The reaction" });
  expect(scheme.querySelector(".scheme-acid-base")?.textContent.replace(/\s+/gu, " ").trim()).toBe(
    "Acid: H₂O Base: HO⁻",
  );
});

test("a reaction naming no acid or base shows no such line", () => {
  renderSn2();
  expect(document.querySelector(".scheme-acid-base")).toBeNull();
});

test("Escape drops a picked source", async () => {
  renderSn2();
  await pressEnterOn("lone pair on O1");
  expect(screen.getAllByRole("button", { name: "lone pair on O1", pressed: true })).toHaveLength(1);
  await fireEvent.keyDown(window, { key: "Escape" });
  expect(screen.queryAllByRole("button", { name: "lone pair on O1", pressed: true })).toHaveLength(
    0,
  );
});

test("a refused tap is explained in the feedback panel", async () => {
  renderSn2();
  await pressEnterOn("C2");
  expect(screen.getByRole("status").textContent).toContain("Start from electrons");
});

test("a racemic state says so under its drawing", () => {
  const session = startStepSession(exampleSessionReaction("e2-anti-periplanar-cyclohexane"));
  render(StepPlay, {
    props: { session, update: () => undefined, heading: "E2", subtitle: "" },
  });
  const caption = screen.getByText(/racemic/);
  expect(caption.textContent.trim()).toBe("trans-1-bromo-2-methylcyclohexane + ethoxide · racemic");
});

test("a stereo question: after correct arrows, tap the centre and check the product", async () => {
  let session: StepSession = startStepSession(
    exampleSessionReaction("sn2-2-bromobutane-inversion"),
  );
  const rendered = render(StepPlay, {
    props: {
      session,
      update: (next: StepSession) => {
        session = next;
        void rendered.rerender({ session });
      },
      heading: "SN2 with inversion",
      subtitle: "",
    },
  });
  await pressEnterOn("lone pair on O1");
  await pressEnterOn("C2");
  await pressEnterOn("bond C2–Br3");
  await pressEnterOn("Br3");
  await fireEvent.click(screen.getByRole("button", { name: "Check" }));
  expect(screen.getByRole("status").textContent).toContain("Arrows correct");
  const checkProduct = screen.getByRole("button", { name: "Check product" });
  expect((checkProduct as HTMLButtonElement).disabled).toBe(true);
  const centre = screen.getByRole("button", { name: /stereocentre C2: not set yet/ });
  await fireEvent.keyDown(centre, { key: "Enter" });
  await fireEvent.click(screen.getByRole("button", { name: "Check product" }));
  const firstAnswer = screen.getByRole("status").textContent;
  if (!firstAnswer.includes("Correct")) {
    // The first tap drew the other configuration: one more tap gives the right one.
    expect(firstAnswer).toContain("Not this arrangement");
    await fireEvent.keyDown(screen.getByRole("button", { name: /stereocentre C2: set/ }), {
      key: "Enter",
    });
    await fireEvent.click(screen.getByRole("button", { name: "Check product" }));
  }
  expect(screen.getByRole("status").textContent).toContain("Correct");
  expect(screen.getByRole("button", { name: "Next step →" })).toBeTruthy();
});

test("after a right racemic answer, the product is drawn with its own wedges", async () => {
  // The SN2 file turned into an SN1-like question (racemic answer right), only to test the screen.
  const file = exampleReactionFile("sn2-2-bromobutane-inversion.json");
  const [step] = file.steps;
  if (step === undefined || step.stepKind === "change") {
    throw new Error("the example has one arrow step");
  }
  const stereoQuestion = {
    acceptEnantiomer: true,
    otherArrangements: [],
    racemicMixture: { isRight: true, feedbackMessage: "Either face." },
  };
  const racemicRight = { ...file, steps: [{ ...step, stereoQuestion }] };
  let session: StepSession = startStepSession(readSessionReaction(racemicRight));
  const rendered = render(StepPlay, {
    props: {
      session,
      update: (next: StepSession) => {
        session = next;
        void rendered.rerender({ session });
      },
      heading: "Racemic",
      subtitle: "",
    },
  });
  await pressEnterOn("lone pair on O1");
  await pressEnterOn("C2");
  await pressEnterOn("bond C2–Br3");
  await pressEnterOn("Br3");
  await fireEvent.click(screen.getByRole("button", { name: "Check" }));
  await fireEvent.click(screen.getByRole("checkbox", { name: /racemic mixture/ }));
  await fireEvent.click(screen.getByRole("button", { name: "Check product" }));
  expect(screen.getByRole("status").textContent).toContain("Correct");
  expect(rendered.container.querySelectorAll(".wedge, .hash").length).toBeGreaterThan(0);
});

test("Share during a run copies the link to the reaction version being played", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  renderSn2();
  // It sits in the step's card ("Step 1 of 1"), beside the drawing, not up in the header.
  const stepCard = screen.getByText(/^Step \d+ of \d+$/).closest<HTMLElement>(".card");
  if (stepCard === null) {
    throw new Error("no step card");
  }
  await fireEvent.click(within(stepCard).getByRole("button", { name: "Share" }));
  expect(screen.getAllByRole("button", { name: "Share" })).toHaveLength(1);
  expect(writeText).toHaveBeenCalledWith(
    expect.stringMatching(/#\/play\/sn2-hydroxide-bromomethane@\d+$/),
  );
});

test("Share during a daily puzzle copies the daily's link, not the hidden reaction's", async () => {
  const writeText = vi.fn(() => Promise.resolve());
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  render(StepPlay, {
    props: {
      session: startStepSession(exampleSessionReaction("sn2-hydroxide-bromomethane"), "daily"),
      update: () => undefined,
      heading: "Daily puzzle #1",
      subtitle: "",
    },
  });
  await fireEvent.click(screen.getByRole("button", { name: "Share" }));
  expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/#\/daily$/));
});

test("Start here's coach: its line, its rings, refused taps and the Check pulse", async () => {
  const { readFileSync } = await import("node:fs");
  const { asReactionFile } = await import("../../../testSupport/exampleReactionFiles.js");
  const guidanceModule = await import("../../startHere/tutorialGuidance.js");
  const text = readFileSync("content/published/hydroxide-and-hydronium/2.json", "utf8");
  let guidance = guidanceModule.startTutorialGuidance(
    startStepSession(readSessionReaction(asReactionFile(JSON.parse(text)))),
  );
  const props = (): ComponentProps<typeof StepPlay> => ({
    session: guidance.session,
    update: (next: StepSession): void => {
      guidance = { ...guidance, session: next };
      void rendered.rerender(props());
    },
    tap: (
      session: StepSession,
      tapped: Parameters<typeof guidanceModule.tapInTutorial>[1],
    ): StepSession => {
      guidance = guidanceModule.tapInTutorial({ ...guidance, session }, tapped);
      return guidance.session;
    },
    coach: guidanceModule.tutorialCoach(guidance),
    heading: "Hydroxide and hydronium",
    subtitle: "",
  });
  const rendered = render(StepPlay, { props: props() });
  // The tutorial keeps its screen as agreed: no reaction scheme above the canvas.
  expect(screen.queryByRole("figure", { name: "The reaction" })).toBeNull();
  expect(document.querySelector(".coach")?.textContent).toContain("Tap a lone pair on the O⁻");
  // One ring, on the O⁻'s top lone pair: the one the arrow is drawn from.
  const rings = document.querySelectorAll(".tutorial-ring");
  expect(rings).toHaveLength(1);
  const lonePairHeights = screen
    .getAllByRole("button", { name: "lone pair on O1" })
    .map((target) => Number(target.getAttribute("cy")));
  expect(Number(rings[0]?.getAttribute("cy"))).toBe(Math.min(...lonePairHeights));
  await pressEnterOn("O4");
  expect(document.querySelector(".coach")?.textContent).toContain("Not that one");
  await pressEnterOn("lone pair on O1");
  await pressEnterOn("H3");
  await pressEnterOn("bond H3–O4");
  await pressEnterOn("O4");
  expect(guidance.session.drawnArrows).toHaveLength(2);
  expect(screen.getByRole("button", { name: "Check" }).classList.contains("pulsing")).toBe(true);
});
