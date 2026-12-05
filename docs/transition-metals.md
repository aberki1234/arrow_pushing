# d-block metals, first piece (pipeline item 14; agreed 2026-12-05)

For the assistant. The owner chose "option B" on 2026-12-05 for Master's periplanone-B week (Still 1979: the
Me2CuLi SN2' and the CrO3·2py oxidation), as the first piece of transition-metal support, built so the full model
(item 14) extends it rather than replaces it. HTML copy for the owner: `transition-metals.html`.

## The model

- **A d-block metal keeps all its d electrons as nonbonding electrons**, counted with the usual rule
  (`stateGraph.ts`): valence electrons = the group number (Cu 11, Cr 6), nonbonding = valence − charge − bonds − H.
  So Me2Cu⁻ is Cu(I) d10 (10 nonbonding), the allyl Me2Cu(III) d8 (8), MeCu d10 (10); CrO3 Cr(VI) d0.
- **The shell limit for the d-block is 18** (valence-shell electrons = nonbonding + 2 × bonds), not the 12 of the
  expanded main-group shell. CrO3·2py is 16; Me2Cu⁻ 14.
- **Oxidation state and dⁿ** are derived, not stored. The first piece uses a simple rule for these complexes: each bond to C, H, O, N counts the metal +1 (σ
  ligands as X-type), dative N (pyridine) as 0, plus the charge. To settle with the owner when the full model starts (L/X ligands).
- Zn and Hg keep their d10 core for now (they are not given full d counts until item 14).

## Arrows

- **Oxidative addition**: an arrow from the metal (its d electrons) to a carbon, the leaving group's bond going to
  the leaving group (Cu SN2', anti). d10 → d8, oxidation state +2.
- **Reductive elimination**: an arrow from one M–C bond to the other carbon (forming C–C) and one from the other M–C
  bond to the metal. d8 → d10.
- **Chromate ester and its elimination**: O→Cr addition, proton transfers, then base removes the α-H, C–H → C=O,
  O–Cr bond → Cr (Cr(VI) d0 → Cr(IV) d2), as a Swern.
- No π-complexes (η² binding), hapticity, ligand exchange counting or 16/18-electron cycle rules yet: those are
  item 14's.

## What changes

1. `core/stateGraphs`: Cu and Cr in the element tables (valence 11 and 6, period 4) with a d-block flag; the shell
   limit 18 for d-block atoms; the strict reader accepts them.
2. `drawing/moleculeDrawing`: a metal's nonbonding electrons drawn as a "dⁿ" label beside the symbol, not as dots;
   the oxidation state shown beside it on the step screen.
3. Picking: a tap on a d-block atom starts an arrow from its d electrons (as a lone pair does).
4. `tooling/reactionLinting`, `chemistryToolkit`: RDKit accepts Cu and Cr; the state atom checks use the new limit.
5. Tests first throughout (strict TDD), with fixture cases for Me2CuLi + an allylic acetate and for CrO3·2py.

## Open questions (to settle while building)

- How the oxidation state reads for mixed ligands (pyridine, acetate) beyond these two reactions.
- Whether to show Li⁺ as the cuprate's counter-ion (as K⁺ is shown in the oxy-Cope).
