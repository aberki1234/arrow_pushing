# Authoring a step's reaction file

The shape is `schema/reaction.schema.json`; terms are fixed in `docs/schema-design.md` §0 (a step
is never an "edge"; state, step, canonical arrows, route preference …). This file holds the
conventions and gotchas the schema does not show. A finished example route is the Periplanone B
drafts in `content/drafts/master/periplanone-b/`, with their generator scripts in `generators/`
(s3.py is the cuprate step with a d-block metal, misconceptions and an override): copy its patterns.

## Text the learner reads

- **`conditionsLabel`**: only what the paper prints for this operation (or for a sister series it
  says is run the same way), in the paper's order: reagent (equiv), solvent, temperature, time;
  sequential additions joined with "; then". Real subscripts and symbols (Me₂CuLi, −78 °C,
  CrO₃·2Pyr, Bu₄N⁺F⁻). Never a value from a patent, review or memory. A spaced " · " splits the
  label: the part before it goes above the arrow, the rest below (a "·" inside a formula, as in
  BH₃·THF, does not split). Commas keep everything above.
- **`reactionClasses`**: from the schema's enum only (acid-base, substitution, aromatic
  substitution, addition, elimination, carbonyl, pericyclic, rearrangement, radical); an oxidation
  is classed by its mechanism (elimination, substitution).
- **`title`**: the reaction's name as a chemist would say it ("Cuprate SN2′ on the allylic
  acetate"); **`subtitle`**: "<Author>'s <target>: <what this step builds>".
- **`learnerPrompt`** on every state a learner starts a step from: what to draw, in one or two
  sentences. When the attacking atom or electrons are not the obvious ones, say which and how to
  tap them (owner, 2026-12-05: a learner did not see that copper itself attacks through its d¹⁰
  chip). Name an unusual tap target explicitly: "tap its d¹⁰ chip (its d electrons)". A prompt
  must not give the answer away (not "draw the E alkene forming").
- **Name atoms by their role in learner text** ("the aldehyde carbon", "the far end of the
  alkene", "copper's d electrons"): the canvas draws no atom numbers. Only the list of drawn arrows
  names atoms by number (C14), so a number may follow a role in brackets in hint 3.
- **`hintTiers`**: three, each more specific. 1: the question to ask yourself (which electrophile,
  why). 2: the atoms involved, by role, and how many arrows. 3: every arrow, by role, numbers in
  brackets: "from the lone pair on the ylide carbon (C50) to the ketone carbon (C1)", never bare
  "from C50 to C1".
- **`misconceptions`**: on the state where the wrong first arrow would be drawn. Each needs an
  `arrowPattern` a learner would really draw (direct SN2 instead of SN2′, 1,2- instead of 1,4-, the
  methyl moving straight from a cuprate), a tag, a severity (`wrong` or `plausible`), and feedback that says what that arrow
  would make and why the real reaction differs. Must not match the correct answer (linted). A
  pattern with a wildcard matches before any later, more specific pattern: order the specific
  ones first.
- **`explanationAfterStep`**: what just happened and why, in two or three sentences, naming
  oxidation-state changes for metals and the reason for any selectivity (even when there is no
  stereo question).
- **`mechanismSummary`**: the whole file in a paragraph. Explain every abbreviation the learner
  meets the first time (EE = 1-ethoxyethyl ether, an acetal protecting group; TBS; Ac) — the owner
  asked what EE was.
- **`references`**: the paper first, with page and the printed words; then any standard reference
  for a mechanism the paper does not explain, flagged in the review sheet for the owner to check
  (a DOI you are not sure of is said to be unsure).
- **Not-drawn lines** carry printed conditions. A repeat of a step already played is worded as one:
  "the other CH₂OH, oxidised the same way". Name only compounds the learner has seen.
- One label per thing: never show an oxidation state, name or abbreviation twice for one atom.

## States and SMILES

- Write the start state; let the engine (via `reaction_builder.py`) produce every later state, so
  each state is exactly what its arrows make. `override` only to add what the engine cannot know:
  the E/Z mark of a double bond that just formed (the engine leaves it unmarked), or a
  configuration the paper fixes.
- **No `/` or `\` on a ring-closure digit**: the engine refuses them. `stereo.engine_smiles(mol)`
  writes a safe SMILES. RDKit's canonical SMILES often breaks this.
- Stereocentres the paper leaves undefined stay unmarked; the linter's
  `stereocentre-unspecified` warnings for them are fine (say so in the review sheet).
  `stereoMeaning` is "racemic" for a racemic synthesis.
- Explicit H atoms only where an arrow touches them (a proton removed, a hydride moved); give
  each a map number.
- Reagents drawn in full only as far as an arrow touches them; the rest of a reagent is a counter-
  ion or an `abbreviatedGroups` label (EE, Ac, TBS). An arrow may not touch an atom hidden in a
  group (linted: `arrow-touches-abbreviated-group`). Spectator ions go in `spectatorMapNumbers`.
- **Map numbers below 100** (the linter cannot read three digits), and the same number for the same
  atom in every file of the route.

## Steps and arrows

- One step per elementary step; a concerted step is one step with several arrows.
- Arrow notation: `docs/schema-design.md` (lone pair `lp O7`, bond `σ C1-C2`, `π C1-C2`; a new bond
  as its destination `σ O7-C3`). For a d-block metal (Cr, Cu, Os) the d electrons are the metal's
  `lp`: `lp Cu80 -> σ Cu80-C14`, described as "d electrons on Cu80".
- The picking rules decide what a learner can tap. Known offers include: a new bond to an
  electron-poor atom or to an atom losing a leaving group; a three-membered ring closure onto an
  atom whose bond to a leaving group outside the ring breaks; reductive elimination between two
  atoms on the same d-block metal. When `drawability.ts` reports a destination "not offered", the
  arrow may be chemically fine but untappable: either redraw the step the standard way or treat it
  as a blocker (an app change, with tests).
- **Accept the common alternative drawing** as a route with `routePreference: "accepted"` that
  rejoins the preferred one: a Lewis acid binding the carbonyl first, then the nucleophile adding
  (owner, 2026-12-05: the BF₃ thioketal); a Wittig through a betaine. Its first step's
  explanation starts "Also correct:". A prompt must not rule out either route. In every
  chromium(VI) oxidation, the elimination is preferred with the base the conditions supply (water,
  pyridine) and accepted with the chromate's own oxygen taking the hydrogen (PCC: that is the
  preferred route). `scripts/add_route.py` adds such a step from a generator.
- **Name the acid and base** (`acidLabel`, `baseLabel`; builder meta `acid`, `base`) whenever an
  outside species protonates or deprotonates: the step screen shows them under the scheme on every
  step. One acid and one base per file, used for every proton transfer (when several could do it,
  Et₃NH⁺ and NH₄⁺, NH₃ and Et₃N, pick one; "Cl⁻, then Et₃N" when the base changes with an
  addition). Add a fresh molecule of each where it acts twice; never let one step's product serve
  as the next step's acid or base. Leave both out when every proton moves within one species
  (owner, 2026-12-05).
- A `stereoQuestion` only where a standard model predicts it (SKILL step 2), with
  `otherArrangements` for each wrong arrangement and a message that teaches the model. Never on a
  double bond in a ring.

## Drawings

- Ring skeletons follow the paper's scheme (a templates file of coordinates read off the scheme,
  bond length 1.5, y up). Keep templates, notes and scripts in `generators/`: the checking scripts
  glob `*.json` in the drafts folder. A template keyed on one ring of a fused system can be
  ignored without warning (`layout.py` finds rings with FastFindRings, which reports the fused
  envelope): if a template seems not to apply, key it on the envelope. Keep one orientation for the whole route.
- Each file's start state looks like the previous file's product (`seed`).
- Reagents sit to the right of the substrate, stacked in a column when there are several
  (`stack.py`); nothing overlaps (`crowd.py` empty).
- The step screen's scheme and the Master map draw only the largest molecule of a state; reagents
  appear only on the canvas.
