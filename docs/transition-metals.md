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
2. `drawing/moleculeDrawing`: a metal's nonbonding electrons drawn as one "dⁿ" chip beside the symbol, not as dots
   (the oxidation state not drawn: see "As built").
3. Picking: a tap on a d-block atom starts an arrow from its d electrons (as a lone pair does).
4. `tooling/reactionLinting`, `chemistryToolkit`: RDKit accepts Cu and Cr; the state atom checks use the new limit.
5. Tests first throughout (strict TDD), with fixture cases for Me2CuLi + an allylic acetate and for CrO3·2py.

## Open questions (to settle while building)

- How the oxidation state reads for mixed ligands (pyridine, acetate) beyond these two reactions.

## As built

- **Built 2026-12-05.** Cu and Cr are in the element tables with a d-block flag and an 18-electron shell (`stateGraph.ts`); RDKit agrees with the strict reader on Me2CuLi, the Cu(III) allyl, CrO3 and the Cr(IV) anion. The arrows above apply (fixture cases in `arrow_application_cases.json`).
- **Osmium added 2026-12-06 (owner, for porantherine's Lemieux–Johnson cleavage).** Os is in the element tables (valence 8, period 6) and is a d-block metal like Cu and Cr: OsO4 is Os(VIII) d0 (no chip), the osmate ester Os(VI) d2. OsO4's [3+2] with an alkene is drawn as three arrows: an Os=O π bond to a new O–C bond, the C=C π bond to the other new C–O bond, and the second Os=O π bond onto osmium (`π Os3-O5 -> σ C1-O5`, `π C1-C2 -> σ C2-O4`, `π Os3-O4 -> lp Os3`; fixture case in `arrow_application_cases.json`, picking test in `arrowPicking.test.ts`).
- **Oxidation state as built:** the group number minus dⁿ (`oxidationState`). For these complexes it is the rule above: a σ bond to C, H, O or N counts +1, a double bond to O +2, and pyridine bonded as N⁺–Cr⁻ counts 0.
- **The d electrons on screen (owner, 2026-12-05):** one rounded **chip** beside the metal holding two dots and the count (“d¹⁰”), tapped like a lone pair, with a larger target than a lone pair. A tap on the metal itself also starts an arrow from its d electrons. The oxidation state is **not drawn** beside the metal (a second “Cu(I)” beside “Cu” read as a duplicate); it is in the chip’s screen-reader name and in the step explanations. A d⁰ metal (CrO3) has no chip and no target, as an atom with no lone pairs has no dots. Arrow descriptions say “d electrons on Cu8”, not “lone pair”.
- **Picking:** a new bond between two atoms bonded to one d-block metal is offered (reductive elimination), and an atom bonded to a d-block metal can take a bond (its M–C bond breaking).
- **Teaching (owner, 2026-12-05):** learners do not expect the metal itself to attack, so the first step that uses a metal's d electrons says so in its prompt (“copper itself attacks: tap its d¹⁰ chip”), and passing a methyl straight to carbon gets feedback that copper bonds first.
- **Li⁺:** shown as the cuprate's counter-ion, as K⁺ is in the oxy-Cope.
