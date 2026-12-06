---
name: drafting-master-syntheses
description: Drafts a total synthesis as a Master challenge (one reaction file per playable step, the challenge file, the review sheet), from the primary paper to drafts in Create. Use when drafting, redrafting or QA-ing a Master synthesis or one of its step reactions.
---

# Drafting a Master synthesis

A Master week is one total synthesis drawn as a route map: every step whose mechanism differs from
the others is a playable reaction file; repeats and protecting-group routine are "not drawn" arrows
carrying the paper's conditions. Read `docs/SPEC.md` §1 "Master" ("What Master is") and
`docs/schema-design.md` §6.3 first: they are the agreed rules. This skill is the process.

Work in `content/drafts/master/<synthesis>/` (gitignored: the repository is public, so sources,
notes, scripts and review sheets stay there). Keep per-step generator scripts there too, so any
file can be regenerated after a change. Shared scripts are in `scripts/` beside this file; each
explains its use at its top.

| Script | Does |
|---|---|
| `reaction_builder.py` | builds a reaction file from a spec: engine states, layout, wedges, lint, drawability |
| `state_engine.ts` | the app's engine: the state after each arrow set (used by the builder) |
| `drawability.ts` | every canonical arrow can be tapped as the step screen offers it, and Check passes |
| `consistency.py` | each step hands the next the same molecule; the last product is the target |
| `layout.py`, `wedges.py`, `hplace.py`, `stack.py`, `hmove.py` | drawing: layout (templates, seed), wedges, explicit H, reagent column, a proton beside the base that took it |
| `crowd.py`, `render.py` | crowded atoms; all states of a file in one PNG |
| `preview.sh`, `preview_state.sh` | the real learner page (step screen, Master map) as a screenshot |
| `stereo.py`, `mapping.py` | engine-safe SMILES, stereo marks, comparing with a reference SMILES |
| `review_sheet.py` | the owner's review sheet from the files and a notes file |
| `add_route.py` | adds an accepted step (an alternative drawing) to a built file |

Run Python with `conda run -n mech_training python`; node tools need the environment's `bin` first
on `PATH` (see `CLAUDE.md`).

## Steps

### 1. Sources

Read the primary paper from its page images (the OCR layer has errors: use it only to search). Write
`content/drafts/master/<synthesis>-sources.md`: the paper's compound numbers, and one row per
operation of the route with the conditions **as printed** (reagents, equivalents, solvent,
temperature, time, yield), the page and column, and where a value comes from if not the paper.

Done when every operation from the starting material to the target has a row with its page, and
every value not printed in the paper is marked "not in the paper" with its real source.

### 2. Route plan

Add a plan table to the sources file. For each operation decide:

- **Playable or not drawn.** Playable: every distinct mechanism, however many steps that makes.
  Not drawn: a mechanism already played in this route, protecting-group routine, workups the paper
  prints. A workup the paper does not print is left out entirely (a step may end at an alkoxide
  and the next start from the alcohol).
- **One file or two.** One file per mechanism. A one-pot sequence of two mechanisms is two files.
- **Only the reacting molecules.** A molecule that waits in the flask for a later step is not drawn.
  A step that makes a reagent the next step uses (an organocatalyst's iminium ion) draws only its
  own molecules and is marked `preparesReagent: true` in the challenge: the map keeps it off the
  line and draws its product on its arrow (not the first or last step; no not-drawn arrows).
- **Stereo question yes/no**, for each step that makes a stereocentre or a stereo double bond:
  name the standard model that predicts it (anti to a ring substituent, chair transition state,
  Felkin, Zimmerman–Traxler, suprafacial/antarafacial rules). No model, or the paper's own argument
  or a measured ratio: no question. Never a double bond in a ring (the linter refuses it).
- **Drawable in the app.** Check every element against `ELEMENT_TO_VALENCE_ELECTRONS` in
  `src/core/stateGraphs/stateGraph.ts` (only Cr, Cu and Os are d-block metals, their d electrons a
  tappable "dⁿ" chip) and every arrow against what the picking rules offer (the rules are listed
  at the top of `src/learner/stepSession/newBondDestinations.ts`; step 4 proves each arrow). Known
  refusals: a new bond between atoms three bonds apart (a four-membered ring), except a 6π/8π
  electrocyclic closure or a [2+2] between two facing C=C bonds (butadiene→cyclobutene stays out); a new bond to an atom that cannot take one (a methyl carbon, water's oxygen);
  metals other than Cr, Cu and Os as reacting atoms; one-electron (fish-hook) arrows on a metal.
  Anything unsupported is a **blocker**: list it with the smallest app change that would fix it,
  or the not-drawn fallback, and ask the owner. App changes follow the repo's strict TDD. A
  blocked step may still be drafted, for when the app catches up: keep it in `blocked/` inside
  the drafts folder, out of the challenge.

Done when every operation has all four decisions written, and every blocker is listed with its
proposed fix.

### 3. Atom numbering

Number the substrate's atoms once for the whole route and keep each atom's map number in every
file (the map, `--seed` layouts and `consistency.py` rely on it). Number the ring atoms as the
paper numbers the target where it can; reagents from 50 up. **Every map number below 100**: the
linter cannot read 100 or more.

Done when a numbering table is in the sources file and covers every atom that is ever drawn.

### 4. Reaction files

Write one generator script per file using `reaction_builder.py` (its docstring shows the spec),
with `seed=` the previous file of the route (after a run of not-drawn arrows the molecule has
changed: start that file from a template, without a seed). Follow `reference/authoring.md` for every field:
labels, prompts, hints, misconceptions, explanations, references, SMILES gotchas.

Done when, for every file: the linter has no errors (warnings each explained in the review
sheet), `drawability.ts` prints "every canonical arrow is drawable", and every state the builder
printed is the molecule the paper draws.

### 5. Drawings

Make each file look like the paper's scheme, and consecutive files look like each other:
a templates file for the ring skeletons (`layout.py --templates`), `seed=` for the hand-over,
`crowd.py` empty on every file, reagents stacked clear of the substrate (`stack.py`), explicit H
clear of other atoms (`hplace.py`). A chain the next step bends (a 1,5-diene before a Cope, a
chain before a ring closure) is drawn already bent, in the next step's shape.

Then look at the real pages: the dev server (`make dev`, port 5173) and `preview.sh` for each
file's step screen at 1300 and 520 px wide (headless Chrome cannot go narrower than about 500).

Done when you have looked at every file's screenshot and every state reads cleanly: no overlaps,
no label on top of a bond, wedges where the paper has them, the same orientation as the step
before.

### 6. The challenge file

Write `challenge/<slug>.json` (shape: `schema/masterChallenge.schema.json`) and
`challenge/masterQueue.json`: the steps in route order, `notDrawnBefore` / `notDrawnAfter` lines
with the paper's complete conditions, the `targetState` (made from the last file's product and
checked against an independent SMILES, e.g. PubChem's, with `stereo.same_relative`), a goal of one
or two sentences and a debrief (what the synthesis achieved, the key ideas of the route, the
reference). Then:

    python scripts/consistency.py <drafts>/challenge/<slug>.json <drafts>

and `preview.sh <drafts> master 1300 2400 <drafts>/challenge` (and at 760 and 520 px wide).

Done when `consistency.py` exits 0, each "not-drawn arrow between" difference is exactly what its
conditions do, and the map reads at all three widths.

### 7. QA

Run the three passes in `reference/qa.md`: **readability**, **synthesisability**, **structure
consistency**. Give them to a fresh subagent with the files, the paper and the sources file, not
your conclusions: a reviewer handed your reasoning tends to return it confirmed. Fix what it
finds and rerun steps 4–6 checks on every file you change.

Done when every finding is fixed or written into the review sheet as a decision for the owner.

### 8. Review sheet and hand-off

Write a notes file and run `review_sheet.py` to make
`content/drafts/master/<synthesis>-drafts-review.html`. For every file it must give the paper
(authors, journal, year, DOI), the page of the step and the complete conditions as printed, plus
the stereo decision with its model. List every decision the owner must make at the top. Open it
for the owner (`cmd.exe /c start "" "$(wslpath -w <file>)"` on this machine).

Done when the sheet covers every file and every blocker, with the reference and conditions for
each.

### 9. Drafts to Create

With the owner's go-ahead, push the files as drafts:

    set -a; . ./.env; set +a
    npx tsx src/tooling/draftSync/runFromShell.ts push-draft <files>

Drafts render in Create only if Create runs the code the files need (a new element or picking
rule needs a deploy first).

To fix a reaction that is already published, set `reactionVersion` to n+1 and
`previousReactionVersion` to n, check the published version is the one you drafted (`pull-draft
--folder <scratch>` and compare), move the folder's `.draft-sync.json` aside, and push: the push
opens version n+1 as a draft for the owner to publish.

## Going live

After the owner has reviewed and **published every step's reaction in Create** (an access token
cannot publish), move the challenge into `content/master/<slug>.json`, add it to
`content/masterQueue.json` (`challengeSlugToWeekCount` if it should run more than one week), run
`make check`, and open a pull request. The deploy shows a challenge only once all its reactions
are published.
