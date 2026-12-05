# QA passes for a drafted synthesis

Three passes, each a checklist applied to **every** file and to the challenge file. Report each
finding with the file, the state or step, what is wrong and the fix; a pass with no findings says
so per file. Give the reviewer the paper (page images), the sources file and the drafts, not the
author's reasoning.

## Readability

Can a student who knows second-year organic chemistry follow each step from the screen alone?

- The prompt says what to draw; where the attacking electrons are not the obvious ones it names
  them and how to tap them.
- Hints rise in three tiers and the third gives every arrow; atoms are named by role (the canvas
  shows no atom numbers), numbers only in brackets. Prompts do not give the answer away.
- Not-drawn lines on the map name only compounds the learner has seen, and stay short; a side
  branch's preparation goes in the debrief.
- Each misconception is an arrow a student would really draw, and its feedback explains the
  difference in chemistry, not just "wrong".
- Explanations say why (selectivity, driving force, oxidation states), in plain sentences.
- Every abbreviation is explained once (summary or debrief); every label appears once per atom.
- The drawing reads: no overlapping atoms or labels (`crowd.py`), reagents clear of the
  substrate, the skeleton oriented as in the previous step and the paper. Look at the screenshot
  of every file (1300 and 520 px) and of the Master map (1300, 760, 520 px).
- Conditions labels are short enough to read on the map, and complete.

## Synthesisability

Is every step real chemistry, as the paper ran it?

- Every condition shown is printed in the paper (or its sister series); nothing from memory,
  patents or reviews. Equivalents, temperatures and times match the page cited.
- Each mechanism is the accepted one for those conditions (paper's own, else a standard textbook
  or review mechanism, cited and flagged for the owner).
- Every intermediate is a reasonable species under the conditions (charges, counter-ions, no
  hypervalent first-row atoms, protonation states fitting acid or base).
- Selectivity claims (regio-, chemo-, stereo-) match what the paper reports; stereo questions only
  where a named standard model predicts the answer.
- Not-drawn arrows carry the paper's complete conditions, and only protecting-group routine,
  repeats of a mechanism already played, or printed workups are not drawn.
- The route as a whole reaches the target the paper made (relative configuration checked against
  an independent SMILES).

## Structure consistency

Do the structures agree with each other and with the paper?

- `consistency.py` exits 0; each difference across a not-drawn arrow is exactly what its
  conditions do; protonation-only differences are unprinted workups.
- Each file's product is the molecule the paper draws for that compound number (constitution,
  relative configuration, E/Z), and each start state matches the previous product.
- Map numbers: one atom, one number, across every file; all below 100.
- Wedges agree with the SMILES (linted) and appear where the paper shows stereochemistry; centres
  the paper leaves undefined stay unmarked, consistently in every file.
- Abbreviated groups are the same group with the same label in every file.
- The challenge's `targetState` equals the last file's product.
