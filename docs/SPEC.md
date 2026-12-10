# ArrowPush — agreed spec (v0.1)

> Source of truth for what has been **agreed with the user** (design grilling, 2026-11-24). Do not silently change
> anything under "Agreed"; if it needs to change, ask the user and edit this file in the same change.
> Items under "Open" are NOT decided. A human-readable copy is `docs/spec.html` — keep both in sync.
> The product is named **ArrowPush** (decided 2026-11-26), at `arrowpushing.com`.

## 1. Product

A website to practise and learn **reaction mechanisms of named reactions** by **drawing curved arrows**, with the system
validating the arrows and giving guided feedback. Comparable in spirit to nrochemistry.com's advanced chemistry quiz and
chemdle.com, but with arrow-pushing input and dynamic guidance. Where a quiz is "correct by choosing, not by drawing",
this product deliberately does the opposite (free arrow input + validation). Its data model is state → arrow group →
next state, with origin/verdict tracking.

- **Audience:** undergrad → grad students revising named reactions; each reaction has a difficulty tier (●○○ … ●●●).
- **Core loop:** show a state; learner draws the arrows for **one elementary step**; app validates; shows resulting
  intermediate; continue. (A whole-mechanism-at-once mode is deferred.)
- **Modes** (shared engine):
  - **Daily puzzle:** one reaction/day, name hidden until finished; **3 attempts per step**; wrong check = −1 pt; hint = −1 pt;
    share grid per step: 🟩 first try / 🟨 retry or hint / 🟥 missed; tiles also carry glyphs (✓ ~ ✕), not colour alone.
    Seeded by date (no server needed).
  - **Practice:** untimed, unlimited attempts, free hints; filter by type/difficulty/status; search.
    **Decks (owner, 2026-11-30; pipeline item 2):** Practice has a second view, **My decks**: the learner's own named,
    ordered lists of reactions, practised one after another and sent to others as a link (§5, "Decks").
  - **Which reactions go in the daily puzzle (owner, 2026-11-26):** by default only a reaction in which some step forms
    or breaks a σ bond other than an acidic X–H (X = O, N, S, a halogen): a heavy-atom σ bond, a C–H, a B–H.
    Resonance drills and plain proton transfers are practice and Learn only (`dailyPuzzleEligible` false). Create
    shows this as a suggestion beside the "Can be a daily puzzle" box (`reactionEditing/publishing/dailyPuzzleSuggestion.ts`),
    like the suggested difficulty tier; the author decides.
  - **Learn (decided 2026-11-25, item 9):** guided **tracks** of **problem sets**, each teaching one concept
    (§5 "Learn"). Practice is the library, organised by reaction; Learn is the path, organised by concept.
  - **Challenge (decided 2026-11-29, not yet built):** a separate tab with **one graduate problem a week**, built on
    the same engine. A Learn graduate track teaches; a challenge tests: no warm-ups, the daily scoring rules (3
    attempts per step, −1 per wrong check or hint), and a **debrief** after finishing (what the authors did, why, the
    history, the reference) in place of a concept card before. Two formats: a **synthesis week** (one natural-product
    synthesis as a **route map**: its scheme with **every mechanistically distinct step** as a playable node, each an
    ordinary reaction; routine steps shown as "not drawn" arrows with conditions; a node's product appears once it is
    finished) and a **mechanism puzzle week** (one to three surprising literature transformations). Weeks come from
    the frozen calendar like the daily; earlier weeks stay playable in an archive. Content and open details:
    `docs/curriculum.md` "Challenges".
    **What Master is (owner, 2026-12-05):** a proper synthetic and mechanistic challenge, like *Chemistry by Design*
    but with more weight on stereochemistry and on understanding the chemistry of the route, at the level of an IChO
    problem. A synthesis week makes playable every step whose mechanism differs from the others and can be drawn (or in
    principle drawn), however many that is; only steps that repeat a mechanism already played, or protecting-group
    routine, are "not drawn". (This replaces "the 3–5 mechanistically interesting steps".) **Conditions shown are only
    those the primary paper prints**, including those it prints for a sister series run the same way; a value found
    only in a patent or review is not shown. A step whose mechanism the paper does not explain is drawn by its
    standard mechanism, checked by the owner. **A stereo question is asked only where a standard model predicts the
    answer** (owner, 2026-12-05): attack anti to a ring substituent, a chair transition state, and the like. Where the
    selectivity rests on the paper's own argument or a measured ratio (Still's peripheral attack on a medium ring, a
    facial selectivity the paper does not explain), the step has no stereo question; its explanation still says what
    formed and why.
  - **Master (decided 2026-12-05 from `mockups/weekly-challenge/`, variant B "Route map"; built 2026-12-05:
    `core/masterChallengeFiles/`, `core/catalogue/masterCalendar.ts`, `learner/masterWeeks/`,
    `pages/MasterWeekPage.svelte`; terms in `docs/schema-design.md` §0):** the
    Challenge tab is called **Master** and sits **after Practice** (Home · Daily · Learn · Practice · Master · Review
    · Progress).
    - **The week (owner, 2026-12-05):** a new challenge every **Sunday at 00:00 UTC**; a week runs Sunday to
      Saturday in **UTC** for every learner (unlike the daily, which follows the learner's local date).
    - **Weekly streak (owner, 2026-12-05):** the small strip of weeks from variant D (without seasons), below the
      route map: a streak indicator and a tile for each of the last 12 weeks showing which syntheses you have done;
      tapping a tile opens that week in the Archive. A week counts towards the streak when its challenge is finished
      before the next Sunday 00:00 UTC; finishing an earlier week from the Archive marks its tile done but does not
      repair the streak.
    - **Files (owner, 2026-12-05, option 3):** a track-style file per challenge, `content/master/<challengeSlug>.json`,
      and a starter-decks-style queue, `content/masterQueue.json`; the calendar follows the daily's rule: it fixes
      only weeks that have started. A challenge can be set to run for several weeks in a row
      (`challengeSlugToWeekCount` in the queue; owner, 2026-12-05: Periplanone B runs two weeks, its first being a
      day long); each repeated week is a fresh run. Details: `docs/schema-design.md` §6.3.
    - **The week's page is the route map:** the week's number and dates, title and goal, then the whole scheme
      **laid out as Synfacts draws a route** (owner, 2026-12-05; no sideways scrolling): structures in 3, 2 or 1
      columns by the map's width (`masterMapColumnCount`), a snake of rows (left to right, then right to left) joined
      by a down arrow under each row's last structure, with its conditions beside it; in one column every arrow points
      down (`masterMapLayout`). Each structure is its substrate or product alone (reagents are in the conditions,
      by-products are left out). A step that prepares the next step's reagent (`preparesReagent`, owner, 2026-12-06,
      from minfiensine's iminium ion: its file draws only the reacting molecules) is kept off the line: its product is
      drawn small on its arrow once done, and that arrow leads straight on to the next step's. A route ending on its last product shows the target in that place: structures, "not drawn" arrows (dashed, with their
      conditions) and the playable steps as buttons on their arrows, with their conditions. Below it, **Your run**:
      one row per step with its score tiles and the total. The **debrief** opens below once every step is done, with
      Share and when the next week opens.
    - **Steps open one after another:** only the next step can be played; later ones show a lock ("opens after
      step 2").
    - **No spoilers:** a step's reaction name and product are hidden (the product as "?") until that step is done,
      on the map, in Your run and on the step screen (as the daily's mystery name). When a step is done, its name
      appears under its arrow and its product on the map. The address names the week and the step number, never the
      reaction slug.
    - **Archive:** a page titled **Archive** (under "Master ›"): one card per earlier week with its number, title, a
      strip of its steps coloured by result, your best score (or "Not tried") and Open map. Every earlier week stays
      playable. **The week page links it with a button**, "📚 Archive", beside the time left, so learners see it is
      there; no button before there is an earlier week. No count of weeks: it only grows, and a number on a button
      reads as things to catch up on (owner, 2026-12-05).
    - **A New label on the tab (owner, 2026-12-05):** the Master tab shows a small "New" to a returning learner (one
      with a run on this device) from the week of Master's first challenge for 4 weeks, until they first open Master
      (progress `masterOpened`). Not to a first-time visitor (every tab is new to them, and Start here comes first),
      and not before there is a challenge.
    - **A challenge's reactions stay hidden until its week (owner, 2026-12-05):** a reaction used by a challenge whose
      week has not started is not in Practice, search, decks or related reactions, and is not picked for a new daily,
      so its name is not seen early. It joins the library when its week starts (the site checks the week itself, no
      rebuild needed). A reaction of a challenge that is not ready yet (a step unpublished) or not queued is left out
      of the catalogue altogether, so publishing a challenge's reactions one by one in Create shows nothing. A
      reaction also used by a shown challenge, or already played by the daily, is not hidden.
    - **The bank is a queue (variant C's model, reusing the daily calendar's design):** challenges are kept in one
      ordered list with no dates. Each new week takes the next challenge not yet shown, and the week is then frozen
      in an append-only calendar, as the daily's started days are. To change the order, the owner reorders the entries not yet
      shown; no dates are pinned. The catalogue build warns when fewer than 4 challenges are left unscheduled; if
      the queue runs out, Master says there is no new challenge this week and points to the Archive.
    - **As built (2026-12-05; the assistant's choices where the above left it open, for the owner to confirm):**
      - A step is done by its **first finished run** (run mode `master`, recorded with `masterStepRef`
        `<weekStart>/<stepNumber>`, `docs/schema-design.md` §7); that run is the step's score in Your run and for the
        streak. A done step can be **played again**; the Archive's card shows each step's **best** run. A step being
        played is **not saved part-way** (unlike the daily): leaving it starts the step again.
      - A week **without a challenge** (the queue ran out) neither counts towards nor breaks the weekly streak.
      - A step is played by the **daily's rules** (3 checks a step; each wrong check and hint costs a point;
        fish-hooks not preselected). Its screen is headed "Route step 2 of 3", with the mystery line, so that it is
        not confused with the reaction's own steps.
      - **Share** copies the week's link (`#/master/week/<weekStart>`), as a daily shares `#/daily`.
      - **The map's structures:** the first step's start state, then each step's product; a step's own start state
        is drawn again only after its "not drawn" arrows (elsewhere the previous product stands for it). A structure
        after a step is a "?" until that step is done, so no later start state gives an earlier product away. If the
        open step starts below the fold, the page scrolls to it.
      - A **strip tile** opens its week's route map; an earlier week's page is the same page as this week's, without
        the time left.
      - **The calendar** starts at the first build with a ready challenge (its file clean and every step's reaction
        published; a challenge with an unpublished step stays out of the queue, with a warning). A shown challenge
        whose file is later removed is carried over from the previous catalogue. The tab is always shown; with no
        challenge this week, Master says so and points to the Archive.
  - **Review (decided 2026-11-29, issue #24; built 2026-11-29: `learner/spacedReview/`, `pages/ReviewPage.svelte`; terms in `docs/schema-design.md` §0):** a tab that
    brings the learner's **past mistakes** back on a spaced schedule (**spaced review**). Agreed with the owner after
    the prototypes and a grilling session, 2026-11-29.
    - **Two kinds of spaced-review item, one mixed queue** (no choice between them, to avoid choice paralysis). A
      **reaction redo** is made when any step of a reaction is not first try (a retry, a hint or a missed step); the
      reaction comes back as itself. A **mistake retest** is made only by falling for an **authored, tagged
      misconception** (a generic rule makes only a reaction redo); it comes back **in a different reaction** carrying
      the same **mistake family**. One mistake retest per mistake family and **mechanism family**: falling for it in a
      polar and in a pericyclic reaction makes two. Clean runs make nothing.
    - **Every mode feeds it:** Practice, Daily, Learn, checkpoints and Review itself. Review plays are a new run mode,
      `spacedReview`, and count towards mastery like any run.
    - **Spacing levels:** gaps of 1, 3, 7, 14 and 30 days (the learner's local days, as the daily puzzle). A clean
      pass moves an item up a level; a clean pass at 30 days **retires** it; any mistake sends it back to 1 day. A
      **mistake retest moves on only in its own review play**; avoiding the trap elsewhere does not count, falling for
      it anywhere sends it back. A due reaction redo moves on when that reaction is done cleanly anywhere.
    - **Nothing new is stored for the schedule:** every item's level and due day is worked out from the stored runs.
      A run gains only the mode `spacedReview` and an optional `retestedMistakeFamily` (the mistake family a review
      play was for). An item belongs to a reaction slug and plays the latest version; a reaction that leaves the
      catalogue drops its item quietly.
    - **Review sittings of 10 plays,** with "Review 10 more" at the end; no daily cap. Overdue first, then due today,
      the two kinds alternating. Within a sitting, a fall brings in another reaction with the same mistake family 3
      plays later, a slip brings the same reaction back 3 plays later; at most one repeat per item, and repeats may
      take a sitting past 10. Played with the **practice rules** (unlimited attempts, hints); a retry or a hint makes a
      play not clean. The reaction's name is shown; **the mistake being retested is not named until the play ends**
      (naming it first would be a hint).
    - **The reaction for a mistake retest:** from its home mechanism family, a reaction carrying a tag of the mistake
      family, never played first; then the difficulty tier closest to the reaction where the mistake was made; then
      the one played longest ago (reused once all have been played).
    - **Stacks** narrow a sitting: everything, one mechanism family (polar, radical, pericyclic, from reaction
      classes: radical if they include radical, which matches the step kinds exactly; pericyclic if they include
      pericyclic, whose steps are recorded as polar; otherwise polar), or one reaction type within it. A mistake retest
      counts only in its home mechanism family, so the family counts add up to everything; type counts may overlap (an
      aldol is carbonyl and addition).
    - **Page: prototype variant A** ("One button"): the number due today with an estimate in minutes and one **Review
      past mistakes** button; "Only review" chips for the families, then the chosen family's types, each with its due
      count; the queue as reaction cards labelled "You got this wrong …" or "A past mistake, in a new reaction"; a
      seven-day "Coming up" strip; "All caught up" (with the next due day) when nothing is due; "Nothing to review
      yet" with links to Daily and Practice before the first mistake. The tab sits between Practice and Progress and
      is always shown; Home shows "N to review" when something is due.
    - **Finished view of a Review play** (in place of the related reactions): a mistake retest says "This tested:
      <mistake family> — <its rule>" with "✓ avoided · next check in N days" or "✕ back tomorrow"; a reaction redo
      says "next review in N days", "Retired" or "Back tomorrow"; another mistake made on the way adds "Also made: X
      (added to Review)".
    - **Progress page:** "recurring misconceptions" is grouped by mistake family, and a **Beaten** list shows mistake
      families whose retests retired.
    - **Mistake families:** the 265 misconception tags (many near-duplicates, 140 used once) are grouped into about
      30–40 named families in a new hand-written file, `content/mistakeFamilies.json`: a learner-facing name and a
      one-line rule each. The reaction linter checks that every tag belongs to a family; tags stay as they are in the
      reaction files. **Reviewed by the owner 2026-11-29:** 35 families, kept even where small (5–6 reactions);
      "Undoing the last step" (`reverse-step`, 134 reactions) is retested like any other; "Possible, but not the main
      route" (real side reactions, no rule that carries over) is marked `"retested": false`, so falling for it makes
      only a reaction redo; a misconception's `severity` plays no part (authors mark retest-worthy mistakes
      `plausible` as often as `wrong`).
    - **Build order:** the assistant drafts the mistake families and the owner reviews them as an HTML page; then the
      linter check; then the schedule logic (test first); then the page. The tab does not ship before the owner has
      reviewed the families.
    - Prototypes (throwaway, branch `worktree-prototype-issue-24-mistake-stack`): the schedule in
      `mockups/mistake-stack/index.html` and `review.html`, the page at `#/review-prototype` in the learner site's
      development server.

## 2. Content scope v1

~15 named reactions, **polar** first: SN1, SN2, E1, E2, aldol, Claisen, Grignard addition, Wittig, Diels–Alder,
pinacol, Beckmann, Fischer esterification, Michael addition, Friedel–Crafts acylation.
**Plus a few radical entries** (radical bromination: initiation/propagation/termination; Barton–McCombie).
Diels–Alder needs a concerted multi-arrow step (3 arrows) — the model must support it from day one.

**First Learn track (decided 2026-11-25): "Electrophilic aromatic substitution"** (renamed from "Aromatic chemistry" on 2026-11-26, slug `electrophilic-aromatic-substitution`: too generic a name), which adds SEAr (electrophilic aromatic
substitution) reactions to the list above. Problem set **"The arenium ion"**: bromination of benzene (FeBr₃),
nitration, sulfonation, Friedel–Crafts alkylation (with its carbocation rearrangement trap), Friedel–Crafts acylation.
Problem set **"Directing effects"**: nitration of anisole (ortho/para) against nitrobenzene (meta) as a contrast pair,
then a halobenzene (deactivating but ortho/para). The track ends with a checkpoint.

**The first SEAr batch (decided 2026-11-26; drafted by the assistant, §6 "Drafting with an assistant"):** about 21
reactions, track `electrophilic-aromatic-substitution`, problem sets in this order:
  1. **Making the electrophile**, each its own reaction: nitronium from HNO₃/H₂SO₄; Br₂/FeBr₃; the acylium ion from
     RCOCl/AlCl₃; the carbocation from RCl/AlCl₃ (with the n-propyl → isopropyl rearrangement); SO₃ in H₂SO₄.
  2. **The arenium ion**: nitration, bromination, Friedel–Crafts alkylation and acylation, sulfonation of benzene.
  3. **Directing effects**: toluene, anisole, phenol (Br₂, no Lewis acid), acetanilide (ortho/para);
     chlorobenzene (deactivating but ortho/para); nitrobenzene, methyl benzoate or benzaldehyde (meta).
  4. **Predict the position**: bromination of acetanilide, nitration of methyl benzoate, Friedel–Crafts acylation
     of anisole, chlorination of toluene (new substrates, so the checkpoint can test transfer while still only
     reviewing earlier problem sets, §5 "Learn").
  5. **Checkpoint**, mixing reactions from sets 1–4.
- **Each SEAr reaction starts from the activated electrophile, its real counter-anion and the arene** (NO₂⁺ + HSO₄⁻ +
  benzene); the counter-anion (HSO₄⁻, FeBr₄⁻, AlCl₄⁻) takes the proton in the last step and regenerates the catalyst.
  No bare H⁺ or unnamed "base".
- **Selectivity** is mostly taught one reaction per substrate, attacking at the observed position, with the Wheland
  resonance argument in hints and explanations. Toluene, anisole, nitrobenzene and chlorobenzene also draw the key
  Wheland resonance forms as steps (polar steps moving only π bonds and lone pairs; there is no resonance step kind).
- **Para is the `preferred` route; ortho is an `accepted` route where it is a real product** (toluene, ~60:40 o:p);
  para only where sterics make it dominant (anisole, acetanilide). **Meta attack on an o/p director is never an
  accepted route**; it is answered with feedback.
- `difficultyTier`: 1 making the electrophile and benzene SEAr, 2 directing effects, 3 reactions with drawn resonance
  steps. `dailyPuzzleEligible: true` for all (the checkpoint only reuses earlier reactions, so none is kept unseen).
- **A pilot comes first**: nitronium formation, nitration of benzene, nitration of anisole (with resonance steps);
  reviewed by the owner before the remaining reactions are drafted.
- **Heteroaromatics** move to the Advanced **Heterocycles** track of the curriculum (decided 2026-11-26,
  `docs/curriculum.md` A5), no longer a second SEAr batch; this track stays as it is.
- **As drafted (2026-11-26, 16 drafts after the 3 published pilot reactions; all 19 published by
  the owner on 2026-11-26; the track is live from `content/tracks/electrophilic-aromatic-substitution.json`):** Br₂ is activated by **AlBr₃** (the strict
  reader has no Fe; the conditions say "or FeBr₃"); SO₃ is the electrophile of sulfonation directly (no separate
  "SO₃ in H₂SO₄" reaction); set 3 is toluene (para preferred, ortho accepted), anisole, phenol (Br₂, pushed from the
  OH), acetanilide, chlorobenzene and nitrobenzene (benzaldehyde left out); set 4 as agreed, chlorination of toluene
  also with ortho accepted; the checkpoint reuses six reactions from sets 1–4.

## 3. Interaction

- **Input = click/tap source, then click/tap target.** Source: lone pair, bond (σ/π) or unpaired electron.
  Target: atom or bond. The app draws the curved arrow. Not freehand strokes. Works with touch, mouse, keyboard
  (Tab to element, Enter to pick, Esc to cancel). Touch is first-class (large hit targets).
  Decided 2026-11-25 (item 7a): **one pick target per bond**; picked as a source it gives its **π electrons first**,
  then σ once this arrow set has used the π electrons (so a bond broken completely is two arrows from it). Every
  lone pair is its own target. When a bond's electrons could form a new bond from either of its atoms, a small
  **"which atom forms the bond?"** menu opens by the tapped atom. **(2026-11-26, from the SEAr pilot):** learners see no
  map numbers, so each candidate atom carries a badge (① ②) that the menu names ("① forms the bond"), lit while its
  option is hovered or focused; badges sit on the free side of their atom and the menu on a side beside the tapped
  atom that covers neither candidate (`moleculeDrawing/choiceMenuLayout.ts`). Screen readers hear "① (C9) forms the
  bond", as pick targets are named by atom label.
  **1,2-shifts (2026-11-26, item 10f):** a bond A–B tapped, then an atom Y bonded to A that is **electron-poor** (C, N or
  O short of an octet, or losing a σ bond to an arrow already drawn in this set) opens the same menu: "① forms a π
  bond" (A=Y, first and focused, as before) or "② shifts across" (B moves to Y: hydride or alkyl shift). Not offered
  when a drawn arrow already bonds B to something else (a base taking the H).
  **Superseded by "point and snap" (decided 2026-11-26 from `mockups/prototype-new-bonds.html`, variant C; build item
  10g):** after a source is picked, the destination is the place nearest the pointer, previewed as a ghost arrow: an
  atom, an existing bond, or a **new bond** (drawn dashed between its two atoms); a click commits. There is no "which
  atom forms the bond?" menu for bond sources and no shift menu: the learner points at the bond they mean, with the
  arrowhead at its middle as in textbooks. **Touch** (no hover): the possible new bonds are drawn as faint dashed
  lines once a source is picked; tapping a line forms that bond; atoms and bonds are tapped as before. Keyboard: Tab
  also reaches each possible new bond ("new bond C1–C6"). In the prototype this took Diels–Alder from 8 taps and 2
  menus to 6 taps, and every other scene to 4 taps with no menus.
  - **Which atom forms the bond (decided 2026-11-29, issue #23; replaces the dashed new-bond places and the touch
    lines above):** a learner report: in propene + HBr even the model answer was marked wrong, because the H is drawn
    above the central carbon and pointing at it picked C2–H. Over every published reaction, 239 arrows in 128
    reactions had the same trap (92 gave the wrong end at the far atom), and no pointer rule fixed it (prototype on
    claude.ai, "Which Atom Forms the Bond", flow 1 chosen). Now new bonds are **not places**: after a bond source,
    the learner taps the **atom** the electrons go to. If only one end of the source bond can bond to it (or it is
    bonded to one end: the π bond, or the 1,2-shift onto it as before), the arrow is drawn. If **both ends** could
    bond to it, the two source atoms get badges **① ②** and the learner taps one (or its badge; Tab reaches the
    badges, read as "① (C1) forms the bond"); the canvas asks "Which atom forms the new bond to H? Tap ① or ②.
    Esc cancels." and draws both candidate bonds dashed, the one pointed at darker. Any other tap is a fresh
    destination tap. About 16% of arrows from a bond (244 of 1525 published) take this third tap. **No dashed lines
    otherwise**: not on touch, not in the Tab order; a mouse preview of an atom shows its arrow and the dashed new
    bond it would form. The drawn-near limit for ring closures goes too (only the chemistry rules below decide).
    Create draws the same way.
  - **Possible new bonds shown:** between molecules, **however far apart they are drawn** (corrected 2026-11-26:
    molecules are laid out apart, and a 2.1-bond-length limit hid every SEAr attack); within one molecule, two
    bonds apart when the receiving atom is electron-poor (the 10f rule: a 1,2-shift) or when the new bond closes a
    three-membered ring onto an atom that loses a leaving group outside the ring (added 2026-12-05, from the owner
    finding the t-BuOOH epoxide closure undrawable: also Darzens, Favorskii), three bonds apart only as a 6π or
    8π electrocyclic closure from a π bond onto the far end of its conjugated triene or tetraene (added
    2026-12-05 for the endiandric acid cascade's cyclooctatriene; butadiene's own closure stays out) or as a
    [2+2] between two facing C=C bonds, the far ends four bonds apart (added 2026-12-06 for Eaton's cubane cage
    closure; a 1,5-diene's crossed C2–C5 stays out), and four
    or more apart when drawn near (ring closure). The receiving atom must be able to take a bond (now also
    a positively charged atom, the P⁺ of a Wittig). Two fish-hooks meeting in one new bond each see it offered.
    A test checks that every authored arrow of the example reactions can be picked, **in any order** (decided
    2026-11-26 from the F1–F5 drafting: a learner never has to draw a step's arrows in one particular order). So a
    1,2-shift is offered onto an atom bonded to a leaving group whether or not its loss is drawn yet; an atom can
    take a second new bond in one step (the epoxide oxygen), only an H is limited to one; an acidic C–H (next to a
    π bond or a positive atom) can take a bond; a proton passed across within one molecule is offered however it
    is drawn.
  - **Fixes from the SEAr review (2026-11-26):** a new bond is offered only to an atom that can take one
    (electron-poor, with a π bond to give up, a radical, an H on O/N/S/halogen or a hydride on B/Al/Si/Sn, or bonded to O, S or a halogen),
    so no ghosts to a methyl carbon; pointing at the **far atom** of a new bond (the acylium carbon) picks that bond,
    from the nearer end of the source bond, while an atom that is a destination itself keeps its meaning. **A drawn H
    no longer breaks symmetry:** results are also compared with drawn hydrogens folded into hydrogen counts, so
    attack at the mirror-image carbon of a ring where only one H is drawn is correct (§4). **Seeded layouts keep
    separate molecules at least 1.5 bond lengths apart.**
  - **To monitor (owner, 2026-11-26):** targets that sit close together. Re-aromatisation is the known case: after the
    C–H bond is picked, the ghost for H shifting to the C⁺ ends beside that C⁺ atom, which is the usual target (π
    bond). A touch tap therefore picks the target nearest the tap (atom centre, bond or ghost midpoint) rather than
    whichever hit area lies on top; watch learners' wrong taps on such steps once it ships. **Resolved for 1,2-shifts
    (2026-11-26, from 3-methylbutan-2-ol + HBr):** the hydride shift and the C=C π bond both anchored on the cation,
    and the π bond won. Now, as in textbooks, pointing at an atom a 1,2-shift lands on means the shift, and the π
    bond is the middle of the C–C bond. If a learner draws an E1 or re-aromatisation C–H arrow before the base arrow,
    pointing at the cation gives the shift; once the base arrow is drawn (the H is taken), no shift is offered.
- **Drawing (decided 2026-11-25):** every heavy atom is **labelled** with its implicit H and charge (CH₃, OH⁻) in v1;
  skeletal display may come later as a setting. **Every lone pair is drawn**, spread evenly through the free space
  round the atom (showing only the relevant ones would give the answer away). One **scale per reaction** (56 px per
  bond, from the start state), so bonds keep their length between steps. **Abbreviated groups** (decided 2026-11-25):
  the author may list bystander groups (`abbreviatedGroups`, e.g. the three Ph on P in the Wittig), drawn as their
  label wherever intact and never tapped; lint rules keep steps and misconceptions off them
  (`docs/schema-design.md` §3.5).
- **Curved arrows (decided 2026-11-30, issue #34; `moleculeDrawing/state/curvedArrowGeometry.ts`,
  `stepArrowTurn.ts`):** each arrow is a cubic Bézier whose last 28 px or more run straight, so the head lies along
  the stroke instead of bent off it. An arrow aimed at an atom **points at its centre**: one forming a bond ends on
  the line from the attacked atom to the arrow's bend, and a bond breaking onto its own atom (σ/π X–Y → lp X)
  **curls** from the bond into the wider free gap beside it, head pointing at X. Arrow ends stay clear of the
  atom's H text, charge and wide symbols (Cl, Br). **One turning direction per step** (clockwise or anticlockwise,
  replacing "bend away from the molecule's centre" for steps whose arrows clash): of the two, the one whose
  canonical arrows clash least (crossing, running alongside each other, a head on another arrow, crossing bonds);
  a step without clashes keeps each arrow's own outward bend. It comes from the step's canonical arrows, so an arrow
  the learner has drawn never moves when they add the next; previews, ghost and revealed arrows turn the same way.
  Curls keep their shape. Measured over the 251 published reactions: heads nearer other text than their atom 17% →
  6% of arrows, reactions with clashing arrows 32% → 8%.
- **Step screen (practice, item 7a):** after a correct check the arrows stay and the step's explanation shows; **Next
  step** moves on with a short cross-fade (none under reduced motion). A change step is an **event card** with
  Continue (no tile, no score). Hints are free; the **third hint shows the canonical arrows as ghost arrows**, which
  the learner draws over and checks (no separate reveal). Outcome per step: first try / after retry / after hint.
- **Step action bar on a phone (issue #30, 2026-11-29):** every button that moves a step on (Undo, Clear, Hint,
  Check; Check product; Next step; Continue) is in one **step action bar** (`StepActionBar.svelte`). On a wide screen
  it sits in the side column between the controls and the feedback panel. At 860 px wide or less, where the columns
  stack, it is **pinned to the bottom of the screen** with a two-line **result line** (the feedback panel's heading
  and first paragraph, empty until something happens in the step), so the learner draws, checks and reads the result
  without scrolling. The full feedback panel stays below the controls; the result line is hidden from screen readers,
  which already hear the panel. All modes (practice, daily, checkpoint, review, Learn) share it.
  **Top bar on a phone (same issue):** at 760 px wide or less the shared top bar (`SiteHeader.svelte`, learner site
  and Create) shows only the brand and a **☰ menu button**; the links, About, Sign out and Theme open in a list under
  it, which closes when a link is chosen, on Escape, or after switching the theme. Wider screens are unchanged.
- **Conditions shown prominently (decided 2026-11-29; layout decided 2026-12-05 from a prototype, variant A; built
  2026-12-05, pipeline item 6):** the conditions decide the mechanism (acid or base, which proton, kinetic or
  thermodynamic), so the step screen shows `conditionsLabel` beside the reaction at reading size, in every mode,
  instead of the small muted "Conditions: …" text beside the step tiles. Needed before the Concepts track "Reading
  the conditions" (`docs/curriculum.md` X2).
  - **Layout:** the reaction as the cards draw it (`ReactionScheme.svelte`, reused: the start state's structures, the
    conditions above and below the arrow, a dashed "?" box), in a card between the step tiles and the canvas, on every
    step (it always shows the start, while the canvas shows the current state). The conditions are 15 px; on a wide
    screen the structures are drawn 1.35 times the cards' size. **Only the substrate is drawn** (owner, 2026-12-05):
    the largest molecule of the start state; the reagents are named in the conditions and by-products add nothing
    (the cards still draw every species).
  - **The acid and base are named (owner, 2026-12-05):** when several species could do a proton transfer, the
    reaction says which acid every protonation uses and which base every deprotonation uses, in the optional
    `acidLabel` and `baseLabel` (e.g. "Et₃NH⁺", "NH₃"), and the canonical arrows use those. The step screen shows
    them as one line under the scheme, on every step ("Acid: Et₃NH⁺   Base: NH₃"), so a learner never has to guess
    which base is wanted. Create edits them on the Start stage, under the conditions.
  - **The whole reaction is always on screen, phones included** (owner): the conditions keep their size and only the
    structures shrink to fit the width. If they would go below 0.75 of the cards' size beside the arrow, the arrow
    with its conditions and the "?" move to a second line (the conditions may wrap there) and the structures take the
    first line alone, never below 0.3 (`learnerSite/model/stepScheme.ts`, `components/StepScheme.svelte`).
  - **Start here's tutorial** keeps its agreed screen, without the scheme.
  - Prototype (throwaway, branch `prototype-conditions-shown`): `?variant=now|A|B|C` on the step screen (A the
    scheme above, B an arrow on the canvas, C a conditions card).
- **Arrow types in the data model from the start:** full arrow = electron **pair** (2 e⁻); half-headed **fish-hook** = 1 e⁻.
  A step is a list of typed arrows (so concerted steps work).
- **Accessibility:** touch first-class, keyboard operable, colour-blind-safe palette, shape+colour in share grid, light/dark theme,
  `prefers-reduced-motion` respected.

## 4. Validation & feedback

- **Strictness (c):** arrows must be valid pushing (real source with electrons, sink that can accept them, electron
  bookkeeping balances) **and** the resulting state must match the to-state of a step leaving the current state
  (up to symmetry and resonance). Right product via nonsense arrows must NOT pass.
  Decided 2026-11-24 (schema pass, details in `docs/schema-design.md`):
  - **Acceptance is by result, checked in the browser on the fly.** Legal, non-redundant arrows whose result matches a
    to-state are correct, so nothing is listed for acceptance. **Symmetry-equivalent** atoms (either water H, any α-H) and
    **resonance forms** (incl. the other Kekulé form) are both handled by comparing σ skeletons under skeleton symmetry.
    That is one linear pass, with no enumeration of resonance forms and nothing precomputed in the file. A result with more
    charged atoms than the to-state is partial progress (`minor-resonance-form`). The next step continues from the curated drawing.
  - **A mechanism is a graph of states** (revised 2026-11-24, replacing "no branching in v1"). Each step goes from one state
    to another and is `preferred` (the textbook route, used for hints and reveal) or `accepted` (also correct). Several
    correct routes may branch from a state and **must rejoin** at a single product. The graph has no cycles, and there is
    exactly one all-preferred route. **Revised 2026-11-26 (item 10e): an accepted route may instead end at an
    alternative product** (a minor regioisomer, e.g. ortho beside para); the all-preferred route ends at the main
    product. Reaching an alternative product is full marks (step outcomes are about the arrows); the accepted step's
    explanation and the product's caption (the linter warns without one) say what was made; the finished view is
    unchanged. Only regioisomers, by authoring convention (E/Z and others wait until a reaction needs them). Example: Wittig, concerted [2+2] or stepwise via the betaine. A valid route the
    reaction does not accept (e.g. O-attack) is a `plausible` misconception. Misconceptions and hints belong to the state;
    the explanation belongs to the step.
  - **`partialArrowSets`** (optional, per step) lists other complete arrow sets for that step, **only** so that
    "right so far" is recognised for them. It replaces the earlier `alternatives`.
  - **Fish-hooks need full bookkeeping:** H-abstraction is 3 fish-hooks; the 2-arrow shorthand is not accepted (it shows
    as partial progress).
- **Feedback layers** (precedence decided 2026-11-24: when an authored misconception matches, it **beats** a generic rule;
  only "meaningless arrow" errors such as an empty source come first. **Also decided 2026-11-24 (build item 4):**
  partial progress comes **before** the generic chemistry rules, and shows **both** parts: the progress ("right so
  far, N more" or the authored message) **plus** any rule the incomplete arrows break ("… but carbon would have 10
  electrons"). Full order: correct → meaningless arrows → misconceptions → partial progress → generic rules → wrong;
  `docs/schema-design.md` §5.1): (1) **generic rules in code**: octet violation, charge imbalance, reversed flow (sink→source),
  source with no electrons, sink that cannot accept electrons, wrong arrow type (pair vs fish-hook);
  (2) **declarative per-state misconception entries** in content, each with a `severity`:
  `wrong` | `plausible` (valid but not the favoured pathway); (3) **tiered hint ladder** (conceptual → narrowing → reveal
  as ghost arrows). Also partial-progress messages ("right so far, N more arrows").
- **Chemistry conventions v1:**
  - Hydrogens that participate in a step are drawn explicitly in that step; others implicit.
  - Stereo (wedge/dash) is **stored and displayed** but **not validated** (validator checks connectivity, formal charges,
    lone-pair/radical counts). SN2 inversion is an explanatory note. **Revised 2026-11-26 (item 12,
    `docs/stereo-validation.md`): stereo validation is being built.** Stereo is stored as SMILES marks (`@`, `@@`,
    `/`, `\`) in `mappedSmiles`; wedges stay the drawing and the linter checks they agree. Arrow application keeps
    untouched stereocentres; a centre the step makes or changes takes the authored to-state's configuration.
    Diastereotopic atoms stop being equivalent, so the syn H of an E2 is a wrong answer. Racemic outcomes: one
    enantiomer drawn, caption "racemic" (the state field `stereoMeaning: "racemic"`, decided 2026-11-28; built with
    phases 1–2 on 2026-11-28). **Stereo question (decided and built 2026-11-28, `docs/stereo-question.md`):** after
    correct arrows, a step an author has given a `stereoQuestion` asks the learner to draw the product's
    stereochemistry (design C: tap each new centre to a wedge, then a dash; a new C=C flips between geometries;
    optionally tick "racemic mixture", which can be the right answer, as in SN1). Authored arrangements are `wrong`
    or `plausible` ("Plausible, but not the major product"); either enantiomer may be allowed. A wrong answer counts
    as a wrong attempt. No hints for it in v1.
  - Reagents/conditions are labels over the reaction arrow (context, not drawable species).
  - Counterions (Na⁺, MgBr⁺) drawn faded, not validated as participants.

## 5. Architecture

- **Validator runs in the browser**: our own arrow-application layer, in a **separate module** (so a Python/synkit-backed
  validator remains possible later). **Decided 2026-11-24 (build item 3):** the browser reads state SMILES with our own
  **strict mapped-SMILES parser** (every atom bracketed and mapped, Kekulé, no aromatic atoms), not RDKit.js; Python builds
  the same graph with real RDKit and shared fixtures require identical graphs. RDKit.js stays an option for later editor needs. Learner site is **static** (CDN-hostable).
- **One implementation, in TypeScript (decided 2026-11-25, item 8 grilling; replaces "Python builds the same
  graph with real RDKit" above and the Python linter below).** The chemistry logic (arrow notation, state graphs,
  attempt assessment), the reaction linter and the catalogue build exist **once, in TypeScript**. The linter and
  catalogue build run as Node command-line tools. **RDKit.js** (the official WebAssembly build) does what Python
  RDKit did: reading ordinary SMILES, 2D coordinate seeding, the state atom checks. It loads only in the editor and
  the Node tools, **never on the learner site**, which keeps its strict mapped-SMILES parser. Tests compare that
  parser with RDKit.js on the shared fixtures. After the port (build item **8.0**) the Python packages, `tools/*.py`
  and pytest are deleted; the conda environment stays only to provide Node. **Done 2026-11-25**:
  `src/tooling/chemistryToolkit/`, `src/tooling/reactionLinting/`, `src/tooling/catalogueBuilding/`; the agreement test is
  `src/tooling/chemistryToolkit/strictReaderAgreement.test.ts`.
- **Code layout (decided 2026-11-27):** `src/` is six tiers, lowest first: core → drawing → learner → tooling →
  create → server. Folders of 10 or more files get ordered subfolders, split by role first (in the two apps: model →
  components → io → workspaces → pages → app) and concept second; at every level a part imports only the parts
  before it, enforced by dependency-cruiser. Tooling above learner keeps RDKit.js out of the learner site by the
  order alone. Details and the role definitions: `docs/code-layout.md`.
- **Rendering:** structures drawn in our own **SVG layer** using **precomputed 2D coordinates per state** (seed from RDKit,
  hand-adjust; stored in content). RDKit is for chemistry, not layout. Avoids layout reshuffles between steps.
- **Learner site (decided 2026-11-25):** **Svelte 5 + Vite, no SvelteKit**: a static single-page app with hash routes
  (`#/`, `#/play/<slug>@<version>`), reading `catalogue.json` and the hashed reaction files. All decisions live in
  pure TypeScript (`src/drawing/moleculeDrawing/`, `src/learner/stepSession/`, `src/learner/siteData/`), tested first; Svelte components
  (`src/learner/learnerSite/`) stay thin, with a few component tests. `make site` builds it into `build/site/`; `make dev`
  serves it. Item 7 is split: **7a** step screen in practice mode (built 2026-11-25), **7b** daily mode, completion
  page and `localStorage` progress, **7c** home, practice list and progress page.
- **Learner progress:** `localStorage` only, with export/import; **no learner accounts in v1**. Built in item 7b
  (`src/learner/learnerProgress/`, `schema/progress.schema.json`; export/import arrives with the progress page in 7c).
- **Weekly return ping (decided 2026-11-29; built 2026-11-29, build item 13):** measures how many learners come back week to week,
  **with no cookie banner**. Cookieless analytics tools (Plausible, Cloudflare Web Analytics) cannot measure return
  by design, because they never recognise a visitor across days. Instead the device works out the answer from its
  own `localStorage` progress and sends only that:
  - **Active week (decided 2026-11-29):** an ISO week, in **UTC**, in which the device attempted at least one
    reaction, i.e. made at least one check on any reaction in any mode. Opening the site without attempting
    anything does not count.
  - **On the device:** learner progress gains four optional fields (four, not three: decided 2026-11-29 during
    the build), `firstAttemptedUtcWeek`, `lastAttemptedUtcWeek`, `attemptedUtcWeekBeforeLast` and
    `lastPingedUtcWeek`. Runs are recorded only when finished, so these are updated on the **first check** of any
    run, finished or not. On the first check of a new week W, `lastAttemptedUtcWeek` moves to
    `attemptedUtcWeekBeforeLast` and becomes W; the ping's `playedInPreviousWeek` = (`attemptedUtcWeekBeforeLast`
    is W−1), so a ping retried later that week still knows it. For existing devices, the weeks are filled in from
    stored runs' start times and the daily results' dates. They go into export and import with the rest of
    progress, and keep updating locally while the toggle is off (so turning it back on reports accurately and
    nobody is counted twice as a new cohort member). **Import merges them as one learner's** (decided 2026-11-29):
    the earlier first week; the last and before-last weeks of whichever side played more recently; the later
    pinged week, so moving to a new device is not counted twice in one week.
  - **The ping:** at most **once per UTC ISO week**, on the first check that week, the learner site sends
    `{isoWeek: "2026-W49", playedInPreviousWeek: true, firstPlayedWeek: "2026-W47"}` and nothing else: no
    identifier, no attempt data, no reaction slugs. It goes by `fetch` with `keepalive`, no credentials, as a
    `text/plain` body (a simple cross-origin request: no preflight) to `POST /api/weekly-return-ping` on
    `create.<domain>` (the Render server, `LEARNER_SITE_ADDRESS` set there); only the learner site's origin is let
    through the cross-site check (any other origin, or every origin when the setting is missing, gets 403), and the
    answer carries CORS headers so the learner site can read its status. One ping at a time per visit. The week is
    recorded in `lastPingedUtcWeek` **only after a success response**; if the server is asleep or unreachable, the
    next check that week tries again. It never shows an error and never delays play.
  - **Refused as impossible (400, nothing counted):** `isoWeek` is not the current UTC week (the previous week is
    also accepted on Monday before 01:00 UTC, for clock skew); `firstPlayedWeek` is later than `isoWeek` or earlier
    than **2026-W48** (the week the learner site first went live, so early learners keep their true cohort);
    `playedInPreviousWeek` is true although `firstPlayedWeek` equals `isoWeek`; any extra field in the body.
  - **Rate limit:** **120 pings per client address per hour**, then 429. Counted in memory only, never stored, with
    the address source sign-in already uses (`CF-Connecting-IP`). Generous on purpose: a university network can put
    a whole lecture behind one address, and each honest device sends at most one ping a week.
  - **The server keeps counters, not rows:** one count per (`isoWeek`, `playedInPreviousWeek`, `firstPlayedWeek`),
    plus weekly counts of pings refused as impossible (400) and as rate-limited (429; counted once per address per
    hour, so a flood is not a flood of writes), to reveal a bot or a client bug. No IP address, user agent or row per ping. Counters are **kept indefinitely** and are part of the database
    export and backup.
  - **The Weekly return page:** owner-only, in Create beside the Users page (reviewers do not see it). Two tables,
    no charts at first, covering every week since the ping launched (the launch week = the earliest week with a
    ping counted; `GET /api/weekly-return`, site action `seeWeeklyReturn`): (1) **weekly return**, one row per UTC week,
    newest first: active devices, devices that also played the week before, the return rate (= pings in week W+1
    with `playedInPreviousWeek` ÷ pings in week W) and its interval; (2) **cohort retention**, one row per
    `firstPlayedWeek`, columns weeks 0–12 since, the share of that cohort active. A line below gives the refused
    and rate-limited counts. Anything quoted publicly is copied from here by hand.
  - **Small-count threshold:** every count is shown; every rate shows its **Wilson 95% interval**; a rate whose
    denominator is **under 20 devices** is greyed and marked "too few to quote" (at 20 devices a 30% rate is about
    ±20 points). Cohort cells for weeks before the ping launched are shown as **not measured**, not 0%.
  - **Consent basis:** first-party, aggregate only, one purpose, not linkable to a person or shared: the CNIL
    audience-measurement exemption from consent, designed to the EU ePrivacy standard because the audience is
    international (Australian law does not itself require a banner). Not a legal opinion.
  - **Disclosure and opt-out:** a short privacy note on `#/about` saying exactly what is sent and that the week
    fields stay on the device (visible in an export). The **Send anonymous usage counts** toggle sits on the
    **Progress page** beside export, import and reset (on by default; off sends nothing), stored in progress
    `settings`; the About note links to it.
  - **Known biases, stated whenever the numbers are quoted:** it counts devices, not people (a phone and a laptop
    count twice); private browsing and cleared storage look like new learners, so return is understated.
  - **Shared-link counter (owner, 2026-11-30; pipeline item 4):** how many new learners arrive through a shared
    link. The Share button's link carries **`?via=share`** in its query (before the hash). On opening, the site takes
    the mark off the address (`history.replaceState`) and, if the device has made **no check yet**, sets the
    progress field **`arrivedThroughSharedLink: true`** (any shared link opened before the first check counts, even
    if the first check comes on a later visit; a link opened after it changes nothing; never unset). It goes into
    export and import; **import** keeps the mark of the side with the earlier first week (either side's when both
    started the same week). **Every ping** carries `arrivedThroughSharedLink` (true or false), so the retention of
    shared-link arrivals can later be compared with everyone else's; a ping without it (a learner site built before
    the field) is still accepted and counted as **not reported**, a non-boolean value is refused. The counters gain
    an **arrival** key column (`shared_link`, `other`, `not_reported`; migration 0007; older counters are
    `not_reported`). The Weekly return page gains a third table, **New devices**, one row per week: new devices
    (active in their first played week), those through a shared link, their **share of new** (of new devices that
    reported their arrival) and **per active device** (new through a shared link ÷ active devices, printed as
    0.10), with the same intervals and greying. The About note names the fourth field and the `?via=share` mark.
    Understated: a link opened without a check, or by someone already using the site, is not counted.
  - **Not covered:** per-attempt data (wrong arrows, misconceptions matched) for research or the corpus. That needs
    a separate **opt-in** setting, off until the learner turns it on, and ethics approval first; not decided.
- **Feedback form (owner, 2026-12-06; pipeline item 23; plan `docs/feedback-form.md`, defaults there open to
  change):** learners report a wrong mechanism, a bug or an idea from the site, with no account and no GitHub
  account, following SynthWriter's feedback widget. Term: a **learner report** (`docs/schema-design.md` §0;
  "feedback" stays the validator's).
  - **Where:** **Feedback** in the shared top bar, just left of About (learner site only; hidden without a server
    address), and **Report a problem with this reaction** under the feedback panel on the step screen, which sets
    the type and attaches the **reaction context** (slug, version, mode, step of steps).
  - **The form:** type (Problem with a reaction · Bug in the site · Suggestion · Other), a message (1–5,000
    characters), an optional screenshot (pasted or picked; scaled on the device to ≤ 1,600 px and < 600 KB), the
    attached context, and the notice "Your message is posted publicly as a GitHub issue (the screenshot isn't).
    Don't include your name or email." **No contact field** (owner). After sending, a link to the issue.
  - **The server:** `POST /api/feedback` from the learner site's origin, no session: checked
    (`core/learnerReports/`), **5 per address per hour** (in memory), a hidden **honeypot** field, saved in
    `arrowpush.learner_reports` (no address), then a **GitHub issue on the public repository** (owner),
    best-effort, at most **20 a UTC day**: the message in a code fence (no mentions, links or images), the
    context, labels `feedback`, `needs-triage` and the type; the screenshot stays in the database.
    `FEEDBACK_ISSUE_REPOSITORY` and `FEEDBACK_ISSUE_TOKEN`, both or neither.
  - **Feedback page:** owner-only in Create beside Weekly return (`seeLearnerReports`): the reports, newest
    first, with screenshot, context, issue link and Delete.
  - The About page's privacy note says what the form sends, that the message becomes a public issue and that the
    address is used only for the hourly limit. Triage: the `triage-feedback` and `implement-approved-feedback`
    skills (`.claude/skills/`), ported from SynthWriter.
- **Daily mode (decided 2026-11-25, item 7b):** each step is worth **3 points**, −1 per wrong check, −1 per hint, never
  below 0. After the 3rd wrong check the step is **missed** (0 points, 🟥): its arrows are shown dashed and the puzzle
  continues from the textbook step's result. Hints cost a point (the third shows ghost arrows). The name and subtitle
  are hidden until the end. An unfinished puzzle is **saved after every check and resumed** after a reload; it counts
  for the day it was started. **Streak:** consecutive days with a finished daily. The **finished view** (both modes)
  names the reaction and shows the tiles, step by step with the arrows in words, the mechanism summary and the
  attribution; daily adds points, streak and the time to the next puzzle. **No share text or Copy button**
  (removed 2026-11-26 at the owner's request, item 11: the emoji line `ArrowPush #142 🟩🟨🟥 5/9` looked jarring);
  a result is always shown as the ✓ ~ ✕ tiles with "5 / 9 points" in ordinary text.
  **Share button (owner, 2026-11-30):** the step screen (at the bottom right of the step's card, "Step 2 of 3", during any run, in the
  accent colour) and the finished view have a **Share** button that copies a link and nothing else, saying "Link copied"; where the clipboard is
  refused it shows the link in a selected box to copy by hand. The link is the reaction version being played
  (`#/play/<slug>@<version>`); in a daily, during or after, it is `#/daily`, so the hidden name is not given away
  (`learnerSite/model/shareLink.ts`, `components/ShareButton.svelte`). The copied link also carries `?via=share`
  for the shared-link counter (§5, Weekly return ping).
- **Home, practice, progress (decided 2026-11-25, item 7c):** **mastery** of a reaction = points of its most recent
  finished run (either mode, same scoring) ÷ that run's maximum, grouped by slug so a new version does not reset it;
  **mastered** = 100%; class mastery averages every catalogue reaction of the class (untried = 0%). **First-try rate**:
  share of steps taken in the last 7 days that were first try, with the change from the week before. The **progress
  page** shows streak and best streak, first-try rate, mastered count, the last 28 days of dailies, mastery by type,
  the top 5 recurring misconceptions (rules by plain heading; misconceptions grouped by tag with their authored
  message), **Practise next** (since 2026-11-26, replacing the reaction library weakest first: at most 3 reactions
  tried but not mastered, lowest mastery first, then the one practised longest ago, each with its last tiles,
  mastery and a Practise link to the latest version; `learnerStatistics/practiseNext.ts`), and **export / import
  (merged) / reset**. The **practice list**
  filters by type, difficulty and status (new / practised / mastered) and searches titles; filters live in the hash.
  The **home** page has today's puzzle, continue practising, mastery in brief and browse by type. The finished view
  adds "Watch out for", up to 3 related reactions (a shared class) and the mastery change.
- **Learn: tracks and problem sets (decided 2026-11-25, item 9; terms in `docs/schema-design.md` §0, format §6.1):**
  - **Structure:** a **track** (e.g. Aromatic chemistry) holds ordered **problem sets**; a problem set holds ordered
    **set items**. A problem set is an **authored, ordered** list of reactions with a stated learning goal, not a class
    filter: it may cross reaction classes, and one reaction may sit in several problem sets. A set item names a
    **reaction slug** (always the latest published version) and a one-line "why this one" note. Each problem set
    opens with a **concept card**: a small Markdown subset (paragraphs, bold/italic, lists; Unicode sub/superscripts)
    and optional SVG figures. Worked-example items (a reaction played back with its arrows shown) are a later,
    cheap addition; single-question drills are not planned.
  - **Nothing is locked:** a suggested order only. **Next up** = the first set item, in track order, that is not done.
  - **Done / mastered:** a set item is **done** once its reaction has a finished run in any mode (practice, daily,
    from Learn or Practice); **mastered** is the existing 100% rule. A problem set shows done / total and its
    mastery. Difficulty tier is shown but does not set the order; problem-set membership does not affect daily
    eligibility.
  - **Checkpoint:** each track ends with a checkpoint problem set (`checkpoint: true`) mixing reactions from its
    earlier problem sets, shuffled once per attempt, **names hidden** until finished. It is a third run mode,
    **`checkpoint`**, scored by the **daily rules** (3 attempts per step, −1 per wrong check or hint, missed steps).
    Daily and checkpoint runs start on electron-pair arrows and show no "radical" tag (decided 2026-11-26), so
    telling radical from polar is left to the learner; practice keeps the fish-hook start and the tag.
    A checkpoint item is done only by a run in that checkpoint (runs record an optional `problemSetRef`,
    `"<trackSlug>/<problemSetSlug>"`, since problem-set slugs are unique only within a track); its runs count
    towards mastery like any other. **An attempt is one sitting on the checkpoint's own page** (built 2026-11-26,
    item 9c): Start checkpoint shuffles the reactions not yet done there (all of them once every one is done) and
    plays them one after another; the order is not stored and no URL names a reaction. Names stay hidden in its
    list until done there.
  - **Authoring:** one hand-written JSON file per track, `content/tracks/<trackSlug>.json` (shape
    `schema/track.schema.json`), in git; the reaction linter checks it and the catalogue build compiles it into
    `catalogue.json`. A set item whose reaction is not published gives a lint **warning** and is left out of the
    build; a problem set with no published item is hidden. A push changing `content/tracks/` also rebuilds the
    site, and so does one changing the code or settings the build uses (2026-11-28: the About page reached Create,
    which Render redeploys on every push, but not the learner site). Tracks move into Postgres with an editor screen only when contributors author problem sets.
  - **Concepts level (decided 2026-11-29, not yet built):** a fifth level of cross-cutting tracks (stereochemical
    outcomes, reading the conditions, kinetic and thermodynamic control, polarity and disconnections), built mostly
    from published reactions with new concept cards, contrast pairs and misconception entries (`docs/curriculum.md`
    "Concepts"). Track files gain the level `concepts` (code letter X, provisional) and Learn gains its level card.
    The **Challenge** tab (§1), named **Master**, joins the header after Practice (2026-12-05).
  - **Pages:** header order Home · Daily · **Learn** · Practice · Progress. `#/learn` (revised 2026-11-26, item 11,
    `mockups/layout.html`): one **level card** per curriculum level (Foundations · First year, Core · Second year,
    Advanced · Third and fourth year, Graduate · Synthesis case studies) holding its tracks in curriculum order
    (F1, F2, …) as **horizontal track cards**: the code, a picture of the track's **showcase reaction** (its whole
    scheme, product included), title, goal, done / total bar, mastery and **Start / Continue** to Next up; the Next-up
    track has the accent border. A level with a live track is open; a level without one is folded and lists its
    planned tracks; a planned track of an open level shows as a faded "Coming soon" card without a picture. Track
    files carry `level`, `curriculumCode` (its letter matches the level) and `showcaseReactionSlug` (one of its set
    items); the catalogue lists tracks by level, then code. The planned tracks come from `docs/curriculum.md`,
    copied into the site as a short list. `#/learn/<track>`: its problem sets as a vertical
    numbered path (title, concept in a line, done count, mastery ring; Next up highlighted).
    `#/learn/<track>/<set>`: the concept card (open until one of its set items is done, then folded; agreed
    2026-11-26 instead of "after the first visit", so no visits are stored), then the numbered set items
    (title, difficulty tier, "why this one", done / mastered mark) and a **Start / Next up** button. The set items
    are reaction cards like Practice's (item 11), numbered.
  - **Reaction cards (decided 2026-11-26, item 11, `mockups/layout.html`):** Practice, problem sets and the daily
    show a reaction as a horizontal card in the SciFinder layout: the start state's species separated by "+", a
    reaction arrow with `conditionsLabel` (its part before the first spaced " · " above, the rest below; a "·"
    inside a formula such as BH₃·THF does not split) and a dashed **"?"** box in place of the product (the
    product is never shown before a run; only a track's showcase shows it); title, type, difficulty and status on
    the right. One card per row. The Home daily card shows the mystery reaction this way.
  - **Drawing in the cards (decided 2026-11-26):** RSC / ACS document style, unlike the step screen: one fixed
    bond length (20 px) everywhere, skeletal (carbons unlabelled except a lone or charged carbon or one bonded only
    to heteroatoms in a species of at most two heavy atoms), Arial labels about 0.68 bond lengths high with true sub-
    and superscripts, lines about 0.05 bond lengths, double bonds 18% of a bond length apart (inside a ring, offset
    toward its centre and shortened; centred on a terminal C=O), bonds stopping short of labels, wedges and hashes,
    no lone pairs. Explicit (mapped) hydrogens are folded into their atom (left out on carbon, "OH" on oxygen); a
    lone O, S or halogen is written hydrogens first (H₂O, HBr, HO⁻); metal counter-ions (Na⁺) are left out, since
    the conditions name the salt. The catalogue carries what the cards need (item 11).
  - **Playing from a problem set** (`#/learn/<track>/<set>/<reaction>`): the step screen shows a breadcrumb
    ("Aromatic chemistry › The arenium ion · 2 of 5"); the finished view replaces the related reactions with
    **Next in set: …** and a link back, or **Problem set complete** with a link to the next problem set. The same
    reaction opened from Practice behaves as before.
  - **Home** gains a **Continue learning** card (last problem set touched and its Next up), beside today's puzzle
    and above continue practising. **Progress** gained a **Tracks** section (each track's done / total and mastery,
    problem set by problem set), removed on 2026-11-26 at the owner's request: the Learn page shows the same. The
    only new stored field is the last problem set touched.
- **Decks (owner, 2026-11-30; pipeline item 2; built 2026-11-30: `learner/customDecks/`, the deck pages in
  `learnerSite/pages/`; plan and prototype findings `docs/custom-decks.md`; terms in `docs/schema-design.md` §0):**
  prototype **variant A** ("Two views"), with starter decks.
  - **Practice has two views,** "All reactions | My decks" (tabs under the heading). All reactions is the library as
    before. Routes: `#/practice/decks` (My decks), `#/practice/deck/<deckId>` (a deck), `#/practice/deck/<deckId>?add`
    (the library in adding mode), `#/practice/deck/<deckId>/<slug>` (a reaction played from the deck),
    `#/practice/deck?name=…&r=…` (a deck link).
  - **A deck** is a name (at most 80 characters) and an ordered list of reaction slugs (at most **60**), stored in
    progress as `decks` (`deckId`, `name`, `reactionSlugs`, `createdAt`, `updatedAt`); export and import carry it, and
    import merges by `deckId`, the later `updatedAt` winning. Mastery, practised counts and Next in deck are worked
    out from the runs, never stored. A deck always plays each reaction's latest version.
  - **Order:** a deck keeps its own order (reordered with ↑ ↓ on the deck page). **Practise next** = the first
    reaction in deck order not yet mastered ("Start" before any is practised).
  - **Progress line:** "7 of 12 mastered · 9 practised" with a bar, on the deck card and the deck page.
  - **My decks:** "Your decks" (cards with the progress line and Practise next, and New deck) and **Starter decks**
    (below; see next item). Empty: "No decks yet" with a line on what a deck is for.
  - **Making and editing:** a "＋ Deck" menu on every library card (tick decks, or name a new one); New deck opens
    the library in **adding mode** ("Adding to X", ＋ Add / ✓ Added on each card, "Add all N shown", Done). The deck
    page: Rename, ↑ ↓, Remove from deck, ＋ Add reactions, Share, Delete deck (confirmed: "Your progress on its
    reactions stays"). "Save as deck" on a problem set copies its reactions in order; the finished view of a run
    has "＋ Deck".
  - **Playing from a deck:** ordinary practice runs (mode `practice`), counted everywhere. The step screen shows a
    breadcrumb ("CHEM2001 week 5 · 2 of 12"); the finished view replaces the related reactions with **Next in
    deck: …** (the next reaction after this one, wrapping, not yet mastered) or **Deck mastered ✓**, and a link back.
  - **Deck link:** `?via=share#/practice/deck?name=<name>&r=<slug>,<slug>,…` (readable; slugs, not versions; order
    as in `r`). The deck page's **Share** button copies it. No server: nothing is stored except on the opener's
    device; the shared-link counter counts arrivals through it as any shared link. An unknown slug is listed as "no
    longer on the site" and skipped; a malformed one is dropped; a link with no valid reaction says "This deck link
    is empty or broken".
  - **Opening a deck link** shows the deck page with "Shared with you" and Save to my decks. **The first time the
    learner starts a reaction from it, it is saved to Your decks** by itself (the banner then says "Saved to your
    decks"). A link whose name and reactions match a saved deck opens the saved deck.
  - **Starter decks:** a few ready-made decks so it is clear what decks do, hand-written in
    `content/starterDecks.json` (`schema/starterDecks.schema.json`: a slug, a name, a one-line description and the
    reaction slugs), checked and copied into `catalogue.json` as `starterDecks` by the catalogue build (an unknown
    reaction refuses the build). Shown under "Starter decks" on My decks for every learner; one opens like a deck link
    and is saved to Your decks on its first play, where it can be changed. The assistant drafts them; the owner
    revises them as content.
  - **No Home card** for decks (owner, 2026-11-30: Home is busy enough).
  - **Later:** Review narrowed to a deck; course and textbook decks (pipeline item 5) as more starter decks.
- **Start here, the guided first session (owner, 2026-12-05; pipeline item 1; plan `docs/first-visit.md`, tried
  as the mockup `mockups/start-here/`; revised the same day: no level reactions, the tutorial opens by itself):**
  show a first-time learner how to tap, then point them to a deck for their level.
  - **Opens by itself** on a device with **no finished run** that has not seen it yet, **landing on Home** (owner,
    2026-12-05: not on a link to another page such as `#/daily` or a deck link), except on arrival through a
    shared link (the learner plays what was sent). A learner's first finished run without the tutorial seen (a shared
    link, or a link to another page) has a quiet "New here? How to tap" link on its finished view.
    Progress stores one flag, `startHereShown`, set the first time the tutorial opens (finished or skipped), so it
    never opens by itself again; exported and imported; the weekly ping is unchanged.
  - **Tutorial**: `hydroxide-and-hydronium` on the real step screen with a guidance layer. Arrow 1 is guided (a
    pulsing ring on the expected pick target, one O⁻ lone pair (the one the arrow is drawn from, the top one;
    owner, 2026-12-05, after trying it: rings on every pair overlapped), and a line of text; any O⁻ lone pair will do; a wrong tap is refused
    with "Not that one: …"). Arrow 2 is the learner's own (the text says what to do; the ring appears only after a
    wrong tap, refused likewise, or 8 seconds without a tap). Then Check pulses, with "Stuck on a step later? Hint
    shows you, free in practice." It teaches only the start tap, the destination tap and Check (the ① ② badges and
    the fish-hook control get one-time tips later, a separate item). An ordinary practice run (mode `practice`). Its
    finished view carries the progress line (Keeping progress, below).
  - **A large "Skip tutorial" button** at the bottom goes straight to Home.
  - **Level**: after Check, "Where are you with organic chemistry?": Starting out, Second year, Final year or beyond,
    Not sure (the first); a large "Skip to the main site" button at the bottom.
  - **The suggestion**: a level opens **My decks** with its starter deck outlined, labelled "Suggested for you" and
    scrolled into view among the others, and a line: "Suggested for second year: Enolates in one week. Prefer a guided
    path? The Enols and enolates track in Learn →" (Learn then marks the track the same way). It points, it does not
    choose. The mark comes from the address only (`?suggested=`). Levels, decks and tracks are in
    `content/startHere.json` (Substitution or elimination? and F1; Enolates in one week and C1; Named reactions for
    finals and G1), checked and built into the catalogue as `startHere`.
  - **Afterwards**: Home as before (Today's puzzle first) with a quiet "New here? How to tap" link, also on Learn and
    Practice; it opens the tutorial, then the level choice.
  - Routes: `#/start/tutorial`, `#/start/level`; the suggestion is `#/practice/decks?suggested=<starterDeckSlug>`.
- **Keeping progress (owner, 2026-12-05; pipeline item 19; plan `docs/first-visit.md`):** progress lives only in the
  browser, and an app's own browser (separate storage) or Safari's 7-day clearing loses it, and the device then counts
  as new.
  - **App-browser notice**: in an app browser recognised from the user agent's documented marks (Facebook, Messenger,
    Instagram, TikTok, Snapchat, LinkedIn, Line; Reddit only if the owner's Android check shows it is recognisable and
    keeps separate storage), a slim bar from the first page: "You're in Instagram's browser. Progress saved here stays
    here: open ArrowPush in your own browser to keep it." with Copy link and, on Android, Open in Chrome (`intent://`).
    Dismissible; it comes back once, on the first finished view.
  - **Progress line for everyone** on the first finished view (the tutorial's, for most learners): "Your progress is saved in
    this browser on this device. Bookmark arrowpushing.com to come back to it."
  - **`navigator.storage.persist()`** once after the first finished run, in Chromium-based browsers only (no prompt
    there); not in Firefox (it asks) or Safari (untested).
  - The About page's privacy note says the browser's name is read on the device for these notices and nothing is sent.
  - **Moved to item 15:** the iPhone "Add to Home Screen" suggestion, built with a manifest and a way to move progress
    once it can be tested on an iPhone.
- **Content format:** **one JSON file per reaction version** (schema: `docs/schema-design.md`). Per reaction: metadata, a graph of
  states (atom-mapped SMILES + coordinates, learner prompt, 3 hint tiers, misconceptions) joined by steps (canonical
  arrows, route preference, optional partial arrow sets, explanation), mechanism summary, version, author, licence.
- **Dev tooling:** a command-line linter checks that arrows applied to each state reproduce the next one and seeds
  coordinates from RDKit. Built in item 5 (2026-11-24) in Python, ported to TypeScript in item 8.0:
  `src/tooling/reactionLinting/` (`npx tsx src/tooling/reactionLinting/shell/runFromShell.ts lint|seed-coordinates`), using the validator
  itself; rules and ids in `docs/schema-design.md` §3.5.
- **Catalogue build** (item 6, built 2026-11-25; ported to TypeScript in item 8.0): `src/tooling/catalogueBuilding/` turns published reaction files into
  `catalogue.json` (with the daily calendar) and content-hashed reaction files; the browser reads it with
  `src/core/catalogue/`. The calendar keeps every date up to tomorrow and fills the next 60 days again at each
  build, least recently played first (owner, 2026-12-10: it used to freeze future dates too, so the first build's
  four reactions filled two months), and the daily puzzle follows the **learner's local date**. Rules:
  `docs/schema-design.md` §6.
- **Visual editor from the start** (needed for community content):
  1. author draws/pastes start state (embedded sketcher — e.g. Ketcher, Apache-2.0 — for **initial structures only**; it has no curved arrows);
  2. author draws arrows with our own SVG layer; editor **applies them to generate the next state** (no hand-drawing every intermediate);
  3. author tidies layout (drag atoms; coords stored per state);
  4. per state: hints and misconceptions; per step: route preference, partial arrow sets, explanation; via form fields;
  5. "Play as learner" preview runs the **same code** as the learner screen;
  6. live lint panel (✕ blocks submission, ⚠ is advice).
  The editor reuses the validator's arrow-application code.
  **Decided 2026-11-25 (item 8 grilling).** Item 8 is split: **8.0** the TypeScript port (above), **8a** editor
  core, **8b** form fields and live lint, **8c** backend.
  - The editor is a **second Vite page** (`src/create/reactionEditor/app/index.html`, `make editor` on port 5174), never
    deployed to the learner host:
    its decisions in plain TypeScript in `src/create/reactionEditing/`, the thin Svelte app in `src/create/reactionEditor/`, the
    dev-server file plugin in `src/create/editorFileServer/` (agreed 2026-11-25 with the 8a plan). "Play as learner" runs the unsaved document in the real step screen (practice
    mode), from the start or the selected state, once every step reproduces its to-state.
  - Until 8c, authored reactions live in **`content/reactions/`** (the test examples stay in `fixtures/reactions/`);
    the catalogue build reads from there. A Vite dev-server plugin lists, opens and saves files there; Download /
    Open file also work without it. Git is the version history. A draft is `content/reactions/<slug>.json`, with
    `reactionVersion` inside; versions arrive with 8c. Generated names are `state-N` and `step-N` (renamed in 8b).
  - A drawn step is kept only if the **validator accepts its arrows** for that step (so redundant arrows are refused
    too): 8a cannot make a step that lint rule 6 rejects.
  - **Start state:** any SMILES RDKit.js reads (aromatic, charges, radicals); it is kekulized and heavy
    atoms are numbered 1…n in SMILES order; hydrogens stay implicit. Since 2026-11-30 the author rarely types it:
    the Start stage builds it from a list of molecules found by name or drawn (see "Create", stage 1).
  - **Generated states keep every atom's coordinates** from the from-state; atoms added by a change step get
    RDKit.js coordinates clear of the others. The author tidies by dragging.
  - A result **identical** to an existing state (up to skeleton symmetry) **joins it automatically** ("joins state
    X"); a resonance form of one is a lint error, not a join.
  - **"Show H"** on any atom of any state turns one implicit H into a mapped H, spread to every state containing
    that atom.
  - States stay stored in full. After changing an earlier state, **"regenerate the states after this one"** (on
    request only) reapplies later steps' canonical arrows, keeps coordinates of atoms still present, and lists the
    steps whose arrows no longer apply, leaving their states unchanged.
  - **Undo/redo** over every edit; deleting a step also deletes states left unreachable, after a confirm naming them.
  - **Mechanism panel:** a list in route order, the preferred route first, each branch indented under the state it
    leaves and ending "joins X"; "add step / add branch from here". A drawn graph comes later.
  - **8a** covers structures and the mechanism (paste, draw arrows, drag, show H, change steps, branches,
    regenerate). **8b** adds every form field (prompt, hint tiers, misconceptions, partial progress messages,
    partial arrow sets, explanation, route preference, step key, caption, annotations, spectators, abbreviated
    groups, wedge style by tapping a bond, reaction metadata) and the **live lint panel**: the full linter about
    300 ms after the last edit, in a Web Worker; clicking a finding jumps to its place. **Misconceptions and partial
    arrow sets are added by drawing** them on the state (a misconception is saved as the exact pattern, then
    loosened by editing its text); a partial arrow set is kept only if it reaches the step's to-state as the
    validator would. Pinning lone-pair angles waits for v2.
  - **Built 2026-11-25 (8b):** as above, plus these defaults: clearing an optional text removes its key (required
    text stays empty for lint); making a step preferred makes the other preferred step from its state accepted;
    a drawn misconception is refused at once if its arrows are a correct answer or would hide one; in Wedges mode
    the author can also open **Edit structure** (Ketcher, item 10h: draw or tidy a state, wedges and rings; the
    start state freely, later states only their layout and wedges); the author chooses **Wedge, Dash or Plain** and taps a bond: the narrow end goes on the more substituted atom
    and a second tap flips it (2026-11-26, replacing the five-step cycle; for trans-1,2-dibromocyclohexane); state
    ids and step keys are renamed everywhere.
- **Backend (for editor/submissions only):** **TypeScript + Svelte** frontend; **TypeScript on Node + Postgres**
  (decided 2026-11-25, replacing FastAPI: the linter runs in the same process) (reaction as JSONB
  document, version table, status column); learner site built from published JSON and served from a static host
  (e.g. Cloudflare Pages). The linter runs server-side on submission.
  **Decided 2026-11-25 (8c grilling):**
  - **Scope:** 8c is for the owner alone, end to end. Contributor sign-up, the reviewer's screen (play-through +
    diff) and "changes requested" are **8e** (renumbered 2026-11-26: 8d is now the Create flow, below).
  - **Content:** Postgres is the source of truth; each published version is also committed to `content/published/`
    in the repo as a backup. The four examples are imported as published version 1 (they stay test fixtures), local
    drafts as drafts. "Edit" on a published reaction makes version n+1 a draft (refused if an unpublished version
    exists).
  - **Server:** **Hono** on Node (tests through `app.request()`), **Kysely** over node-postgres with plain SQL
    migrations matching schema-design §8, hosted on **Render Starter** ($7/month). It serves the built editor at the
    same address; the editor saves through the API there, and `make editor` keeps the local file mode.
  - **Database:** **Supabase free**, used as plain Postgres through its pooler (IPv4); tables in their own schema
    `arrowpush`, the Data API off, row-level security on with no policies, the server on its own role. A scheduled
    GitHub Actions workflow runs a daily keep-awake query and a weekly `pg_dump` with a read-only role. Tests use
    **PGlite** (a fresh database per test file); an optional run against Docker Postgres before a deploy.
  - **Sign-in:** GitHub OAuth, with an allow-list (numeric GitHub user ids) holding only the owner's account.
    Sessions: a random token in an httpOnly, SameSite=Lax cookie, signed, stored in Postgres, 30 days.
    **Changed 2026-11-25 (8c part 2, agreed with the user):** sign-in uses the library **Better Auth** rather than
    hand-written OAuth; its tables `users`, `sessions`, `accounts`, `verifications` replace the hand-written users
    and sessions tables (schema-design §8), GitHub tokens stored encrypted.
  - **Publishing:** one **Publish** action: the full lint runs on the server and any error refuses it (warnings
    shown); a one-time CC BY-SA 4.0 agreement is recorded with its date; submitted → published in one transaction;
    then a `repository_dispatch` starts a GitHub Actions workflow that exports the published versions from a
    read-only endpoint, commits the backup files, builds the site with the live `catalogue.json` as
    `--previous-catalogue`, and deploys to **Cloudflare Pages**.
  - **Defaults chosen with the 8c part 1 plan (2026-11-25):** the licence is agreed **once per author**: the
    first Publish needs the tick, later versions record the date of that first agreement. The **server numbers
    versions**: on every save it sets the stored document's `reactionVersion` and `previousReactionVersion` to
    the row's, whatever the editor sent. Saving a reaction whose versions are all published is refused ("use
    Edit"); only the reaction's owner saves or edits it; the owner or a reviewer publishes.
  - **Defaults chosen with 8c part 3 (2026-11-25):** the first deploy is run by hand with "start a new
    calendar"; every later deploy must fetch the live `catalogue.json`, so a failed fetch never resets the
    calendar. The weekly dump leaves out session, account and verification rows (sign-in tokens), and is
    uploaded only encrypted with age to the owner's public key (repository variable `DUMP_AGE_RECIPIENT`; 2026-11-27,
    from the open-source audit: a public repository's artifacts are downloadable by anyone). Publish in
    the editor saves the draft first.
  - **Read-only role (decided 2026-11-25):** the dump connects as `arrowpush_readonly`, which migration 0002
    gives SELECT and one read policy per table (`--enable-row-security`), not BYPASSRLS. The server's role owns
    the tables (it runs the migrations), so row-level security does not restrict it; every other role sees no
    rows. On Supabase the owner makes `arrowpush_readonly` first (LOGIN, password) as `postgres`.
  - **Addresses:** the hosts' own (`*.onrender.com`, `*.pages.dev`) until the name and domain are chosen, before the
    site is announced to learners (a new domain resets learners' saved progress; Export / Import carries it).
- **Create (item 8d, decided 2026-11-26 from the mockup `mockups/create.html`):** the editor is **reskinned** into a
  staged flow that shows only the fields the current stage needs (the 8b editor showed every field at once). It is
  **for the owner alone**, built so that opening it to contributors (8e) is a small step.
  - **What stays:** every decision in `src/create/reactionEditing/`, the server's API, the database, Play as learner, live
    lint in a worker, and `make editor`'s file mode (the new pages work on `content/reactions/` too). Mostly the
    Svelte pages in `src/create/reactionEditor/` change.
  - **Create home ("Your mechanisms"):** each reaction with a thumbnail, its status (draft / submitted / changes
    requested / published) and a progress line ("mechanism done, teaching 4 of 9"); **New mechanism**; **Improve a
    published one** (Edit → version n+1, as in 8c).
  - **Four stages**, shown as a stepper; a suggested order, never locked:
    1. **Start:** the reaction's name, the starting materials, and optional conditions. Nothing else; the slug
       is made from the name. **Changed 2026-11-30 (the owner: typing SMILES was annoying; two prototypes rated by
       an independent reviewer, the molecule list chosen over an inline Ketcher canvas):** the starting materials
       are a **list of molecules, each a card** (its drawing, an editable name, ✎ redraw in Ketcher, ✕ remove),
       added by
       - **name**: a box searching Create's own list of about 140 common reagents and substrates
         (`reactionEditing/draft/commonMolecules.ts`; names, formulas, abbreviations: hydroxide, NaOH, tBuBr, Br2;
         a salt is its reacting ion; small typos forgiven), and, failing that, **looked up online on PubChem**
         (only the typed name is sent; the card keeps the typed name);
       - **the reaction's name**: molecules it mentions are offered as one-click chips (not a name used as the
         kind of reaction, "hydride reduction");
       - **drawing** one in Ketcher (a dialog), or **pasting SMILES** (kept as a fallback).
       Iron is not an element states hold, so FeBr₃ / FeCl₃ are offered as AlBr₃ / AlCl₃ with a note saying so.
       Together they are drawn as the first state; the molecules are joined as SMILES and laid out by RDKit (a
       drawn layout is not kept). A missing name or no molecules is said beside the field.
    2. **Mechanism:** the drawing with **Arrow**, **Fish-hook**, **Move atoms** and **⋯ More** (Show H, Add a
       molecule = a change step, Wedges, Shorten a group = abbreviated groups, Edit as SMILES with regenerate); a
       **row of state thumbnails** under the drawing; **Make the step**, refused at once with the reason when the
       validator refuses the arrows; after it, one optional "Why does this step happen?" (the explanation), **Another
       step from here** and **Another correct route** (a branch).
    3. **Teaching:** a **to-do list** built from the draft's fields (lint findings shown on their item; a new
       draft fails the schema, so lint alone cannot drive it), grouped by step, each item marked needed,
       recommended or optional: the question the learner sees (prompt), hints (one needed, three best; the third
       shows ghost arrows), why it happens, common wrong answers (drawn on the molecule, then the message and
       wrong / plausible; loosening the pattern and atom roles under "Match more than this exact drawing"), and the
       summary at the end (needed: the schema requires it; the mockup showed it optional). One item open at a time beside a small drawing of its state.
    4. **Publish:** Play as learner; the checks written as tasks with **Fix →** (going to the stage and item);
       reaction type and difficulty (suggested from the mechanism, changeable), a one-line description; **More
       details** (authors, references, caption); **Advanced** (step keys, state ids, partial arrow sets and partial
       progress messages, spectators, annotations, the mapped SMILES); the licence tick; **Publish** for the owner
       (**Submit for review** for a contributor, 8e).
  - **Hosting: one domain**, **`arrowpushing.com`** (bought by the owner 2026-11-26; set up in 8d part 3). The learner site at `<domain>` on Cloudflare Pages; Create at
    **`create.<domain>`, served by the Render server** with its API, so the editor and API share an origin (no
    CORS, the sign-in cookie unchanged). RDKit.js and the editor stay off the learner host. Until the domain is
    bought, Create stays at the `onrender.com` address. The Create pages reuse the learner site's header and styles
    and link back to it.
  - **Search and link previews (decided 2026-11-29 by the owner):** the learner site's title is
    "ArrowPush – practise organic reaction mechanisms" (an en dash, not an em dash) and its description, used by
    search engines and link previews alike, is "Learn organic reaction mechanisms by drawing the curved arrows
    yourself, one step at a time, with instant feedback. Daily puzzle, practice and guided tracks." (at most 160
    characters). It names `https://arrowpushing.com/` as canonical, carries Open Graph tags and a `<noscript>`
    summary. Create's pages are `noindex`. Routes are in the hash, so only the home page can be indexed.
  - **One top bar for both (changed 2026-11-26 by the owner, replacing "learners see no Create tab"):**
    Home · Daily · Learn · Practice · Progress · **Create** on the learner site and on Create alike
    (`learnerSite/model/siteNavigation.ts`, `SiteHeader.svelte`), so they read as one site. The learner site's Create
    tab links to `VITE_CREATE_ADDRESS` (the deploy workflow passes the `BACKEND_URL` variable); Create's other
    tabs link to `VITE_LEARNER_SITE_ADDRESS`. (Until 8e, anyone not on the allow-list who signed in saw
    "Creating is invite-only for now"; since 8e anyone signs in as a contributor.)
  - **The theme is shared by both sites (fixed 2026-11-26 at the owner's report):** the light/dark choice is
    kept in a cookie on the parent domain (`arrowpush_theme`, Domain=`arrowpushing.com`, a year) as well as in
    the learner's progress, and each site reads the cookie first at start (`learnerSite/io/sharedTheme.ts`);
    `localStorage` alone is per origin, so the two sites never saw each other's choice.
  - **Defaults chosen while building the pages (2026-11-26):** the draft **saves by itself** about 1.5 s
    after the last change to it, and at once on going back to Your mechanisms (no Save button; Download the
    JSON file stays on Publish); a new draft names the signed-in user as its author; Publish's checks list
    the needed teaching items still missing as well as the lint findings; the Create home lists reactions
    without thumbnails (its list has no documents); "Submit for review" waits for 8e, so a role that may
    not publish sees no button; hint tiers left empty at the end are dropped.
    A check clicked on Publish goes to its stage, opens the folded section holding its field, scrolls to
    it, focuses it and flashes it briefly (`fieldFocus.ts`; each field carries `data-field`).
  - **Ready for contributors:** every "may this user …" decision on the server sits in one module, by site role
    (owner / reviewer / contributor, already a column of `users`); the editor asks the server for the signed-in
    user's role and shows Publish or Submit for review from it. 8e then adds sign-up beyond the allow-list,
    Submit, the review screen (play-through + diff), changes requested and the header tab.

## 6. Community content & moderation

- Contributors sign in via OAuth (e.g. GitHub/Google); learners don't need accounts. (8c: the owner only, by GitHub;
  contributors arrive in 8e.)
- Submission gated on linter passing (arrows reproduce each state; every step has ≥ 1 hint — mockup shows a 3-tier minimum as advice).
- Status flow: **draft → submitted → changes requested | published**. Only the owner (later, named reviewers) publishes.
- **Published versions are immutable**; an edit creates a new version, old versions stay reachable (learner progress points at a version).
- Reviewer sees a play-through plus a diff against the previous version.
- **Licence:** CC BY-SA 4.0, contributor's name shown on the reaction page, agreed at submission.
- **Code licence (2026-11-27, ahead of open-sourcing):** AGPL-3.0-or-later (`LICENSE`), `"license"` in
  `package.json`; reaction content stays CC BY-SA 4.0 (`content/LICENSE`, and each reaction file's `licence`).
  The AGPL asks that users of the network service be offered the source, so both apps link to it.
- **About (2026-11-27, the owner's request):** an **About** link in the shared top bar, just left of Theme (after
  Sign out on Create), opens the learner site's `#/about`: the source code on GitHub, the two licences with
  their full texts, the credits (the author, the reactions' authors, Clayden et al., RDKit, Ketcher and the
  rest of the stack) and how to contribute. It needs no catalogue, so it shows even if the reactions fail to
  load. Where Create does not know the learner site's address it reads **Source code** and links the
  repository itself (`learnerSite/model/siteNavigation.ts` `aboutLink`, `pages/AboutPage.svelte`).
- **Contributors (item 8e, decided 2026-11-26):**
  - **Anyone who signs in is a contributor** (site role `contributor`): they draft and submit; nothing goes live
    without a review. The GitHub allow-list stops deciding who may sign in (it keeps naming the owner).
  - **Sign-in with GitHub or Google** (Better Auth's two providers; the owner sets up a Google OAuth app).
  - **Reviewers:** the owner and the contributors the owner promotes on a small Users page. Reviewers review and
    publish; only the owner changes roles.
  - **Improving someone else's published reaction** is allowed: the contributor's copy goes to review as the
    reaction's next version, credited to both authors; the original author is not asked first. (The rule "only
    the reaction's owner saves or edits it" becomes: the author of the unpublished version saves it; anyone may
    start the next version of a published reaction, while no other unpublished version exists.)
  - **Agreed 2026-11-26 from the mockup `mockups/review.html`:**
    - **Sign-in page** with GitHub and Google; Create gains a sub-navigation **Your mechanisms · Review (n) ·
      Users** (Review for reviewers, Users for the owner).
    - **Contributor:** Your mechanisms shows a banner when changes are requested and the reviewer's overall note
      on the reaction; the Publish stage shows the reviewer's notes (each with "Go there →"), an optional note to
      the reviewer, the licence tick and **Submit for review**. "Improve a published one" lists every published
      reaction ("Suggest version n+1").
    - **Review queue**, oldest first, each marked new reaction / improvement / resubmitted. **Review screen:**
      Play as learner; by default **only what changed** against the previous published version (text with
      deletions and insertions, a changed state as before / after drawings, a new wrong answer as its drawing;
      a new reaction shows everything); notes pinned to a change plus an overall note; **Publish** or **Request
      changes**.
    - **Users page** (owner only): name, sign-in provider, reactions, joined, and a role menu Contributor /
      Reviewer / **Blocked** (a blocked user can sign in and see their drafts but not save or submit; their
      submissions leave the queue).
    - **Notifications in the site only** for now (the Review count, the contributor's banner); email later.
    - **At most 20 open drafts per user** (draft, submitted or changes requested; raised from 5 on 2026-11-26 so an
      assistant's batch fits at once). **The owner has no limit** (2026-11-27, the owner's request: site action
      `keepUnlimitedDrafts`, `src/server/reactionDatabase/model/sitePermissions.ts`); Create shows them only the count.
    - **Submitted drafts stay editable**; saving one takes it out of review (back to draft).
    - **Deleting a draft** (2026-11-30, the owner's request): each of one's own unpublished versions (draft, in
      review, changes requested) on Your mechanisms has **Delete**, which asks first ("Delete version 3 of SN2?
      Version 2 stays published. This cannot be undone."). Only that version goes, with its review notes (a
      submitted one leaves the queue); deleting version 1 deletes the reaction, so its slug is free again;
      published versions are never deleted. Only the version's author deletes it (not the owner for someone
      else's); a blocked user and an access token cannot. `make editor` deletes the file in `content/reactions/`.
      (`DELETE /api/reactions/:slug/draft`, `reactionDatabase/reactions/draftDeletion.ts`,
      `reactionEditor/io/draftDeleting.ts`.)
    - **Review notes** clear when the contributor submits again.
    - **A reviewer cannot review their own submission**; the owner may still publish their own directly.
  - **Defaults chosen while building 8e (2026-11-26; open to change):**
    - Only the **owner** publishes directly; a reviewer's own versions go through review like anyone's (read
      from "a reviewer cannot review their own submission; the owner may still publish their own"). A reviewer's
      own submissions are left out of their queue.
    - The owner is made by the GitHub allow-list when that GitHub account is created or linked; Google
      accounts are linked to a GitHub one only when both providers verified the same email.
    - **Your mechanisms can be filtered** (owner, 2026-11-26): All · Drafts · Published, each with its count;
      Drafts are every row not yet published (draft, in review, changes requested).
    - **Publishing several at once** (owner, 2026-11-26), for small changes such as an assistant's text-only next
      versions: whoever may publish directly ticks their own unpublished versions (or Select all), then **Publish
      selected (n)** and a confirmation. Each goes through the usual publish (server lint, licence), one after
      another; a refusal does not stop the rest, and one message lists what was published and what was refused
      (`reactionEditor/io/batchPublishing.ts`).
    - Your mechanisms lists the reactions whose newest version the user wrote, and their own published ones;
      someone else's published reactions are only under "Improve a published one" ("Suggest version n").
    - **Who reads an unpublished version** (2026-11-27, security fix from the open-source audit): its author,
      the reaction's owner, and reviewers and the owner of the site (`seeEveryReaction`). Anyone else gets 404, as
      if it did not exist, and "the newest version" of a reaction is the newest one they may read (its newest
      published version). Published versions are public (`reactionDatabase/reactions/versionReading.ts`).
    - **Request size** (2026-11-27, from the open-source audit): the server refuses an API request body over 1 MiB
      (413) before any route reads it; the largest published reaction is 57 KB (`serverApplication.ts`).
    - **CI** (2026-11-27): `.github/workflows/ci.yml` runs `make lint`, `make test` and `make site` on every pull
      request (forks included, without secrets) and every push to `main`. Contributor docs: `CONTRIBUTING.md`,
      `SECURITY.md` (private reports through GitHub), `.env.example`.
    - An author is added to the next version's `authors` once (not if they wrote a version of it before, or
      own it). Saving the same document again leaves a submitted version in review (only a changed draft is
      taken out); Create skips an autosave already done by Submit or Publish.
    - What changed is listed per item: each reaction field, each state's structure, prompt, caption, labels,
      each hint, each wrong answer (by its id), each partial answer, each step's arrows, partial arrow sets,
      caption, explanation and details. A changed or removed text shows deletions and insertions word by word;
      a new wrong answer is drawn with its arrows when they are exact.

- **Account deletion (2026-11-30; defaults chosen while building it, open to change):**
  - **Where:** a signed-in user opens **Your account** in the top bar (just before Sign out) on Create: who is
    signed in, what deleting removes and keeps, and **Delete my account**, enabled only once they type `DELETE`.
    Afterwards they are signed out (Better Auth's sign-out cookies) and Create starts again at its sign-in page
    (`reactionEditor/pages/AccountPage.svelte`).
  - **Deleted, in one transaction:** the `users` row, their sessions, sign-in accounts (GitHub / Google links),
    the verifications naming them, their access tokens, and every **unpublished** version they authored (draft,
    submitted, changes requested) with the reviews of those versions; a reaction whose only version was one of
    those goes too.
  - **Kept:** their **published** versions, unchanged (CC BY-SA 4.0 cannot be withdrawn; the credits inside the
    published document stay as published, and so does the licence agreement date on each version). Every row
    still naming them is given to the **site owner's account** (the oldest owner): the published versions'
    `author_user_id`, the reactions they own (`owner_user_id`) and the reviews they wrote (`reviewer_user_id`).
    Migration 0006 lets a published version's `author_user_id` alone change; everything else stays immutable.
  - **The owner's account cannot be deleted** (site action `deleteOwnAccount`, every role but the owner's;
    refused 403 `owner-account-kept`, and Your account says why). Refused 409 `no-site-owner` while there is no
    owner's account to keep the published work.
  - **Server:** `DELETE /api/me` with `{confirmation: "DELETE"}`: a session only (an access token is refused),
    the server's own Origin, and always the session's own user (`backendServer/routes/accountRoutes.ts`,
    `reactionDatabase/users/accountDeletion.ts`). Better Auth's own `deleteUser` stays off: it would delete
    outside this transaction, and the foreign keys would refuse it.
  - The About page's privacy note says a Create account can be deleted and what stays.

- **Drafting with an assistant (decided 2026-11-26).** To speed up content, an assistant drafts reactions and the
  owner only reviews them (and corrects conditions) in Create before publishing.
  - **Phase 1 (build item 10):** the assistant (Claude Code in this repository) writes reaction files locally,
    lints them, and pushes them to `create.arrowpushing.com` **as drafts owned by the owner's account**.
    - **Personal access tokens:** stored hashed, revocable, with an expiry; minted by a server command
      (`create-token --user <email>`); no token page in Create until phase 2. The backend accepts
      `Authorization: Bearer <token>` beside the cookie session.
    - **A token may only read its user's reactions and save drafts**: never submit, review, publish or change roles,
      whatever its user's site role. Publishing stays a person's click in Create. **Changed 2026-11-26 (owner):** a
      pushed draft may start the next version of a published reaction (as Edit does) when every version is
      published and the file builds on the newest (`previousReactionVersion`); it is a draft like any other.
    - **Draft sync** (one module, a command line on top): `check` (the linter), `push-draft <file|dir>` (refuses a
      file with lint errors; sends the content hash of the draft it last saw, and the server refuses the save when
      the draft changed since, or the slug is published and the file does not build on its newest version), `pull-draft
      <slug>` (fetches the owner's edited draft to work on).
      The owner's edits in Create are never silently overwritten.
    - **What the assistant writes:** every learner text (prompt, hints, misconception and partial-progress
      messages, explanations, summary), the textbook `conditionsLabel` (the owner corrects it), tiers and daily
      eligibility, and the track file. **`authors` is the owner alone** for now; no "drafted with an assistant"
      mark.
  - **Phase 2 (after the SEAr batch; detailed design deferred):** a remote **MCP server** on the same Render service
    (`/mcp`), with the same tokens, so other people's agents can draft too: a format brief, check, apply arrows,
    pull, save draft; no publish tool; rate-limited; a token page in Create.
  - **Reused:** the design of RetrosynthWeb's `refinement_mcp` (checking separate from saving, no confirming tool,
    a token tied to an account, rate limits), not its Python code. **Not used:** synkit's `mechsearch` (A* search
    trained on USPTO; weak on SEAr: a Kekulé-dependent Wheland replay bug, hand-fixed nitration and Friedel–Crafts
    records; a heavy Python stack). Its arrow notation is the same as ours (`lp O1 -> σ O1-C2`), so its reviewed
    routes could be imported one day.

## 7. Mockups (done 2026-11-24)

Static HTML/CSS/vanilla JS in `mockups/` (no build step; open `mockups/index.html`). Clean, slightly playful; light/dark.
Pages: `index` (home), `daily` (before/in progress/finished), `practice` (filters + 16 reaction cards), `step` (clickable
arrow drawing; SN2, 3-step aldol, radical fish-hook step; mock-state forcing bar; `?mode=daily|practice`), `complete`
(summary + attribution), `progress` (streak, history, mastery, misconceptions, library, export/import), `editor`
(timeline, canvas, lint/hints/alternatives/misconceptions/submit tabs). Validation in the mockup is hard-coded in
`mockups/scenes.js` (shape of future content: states, coords, arrows, diag entries, partials, hints). Verified in headless
Chromium: no console errors. Emoji (💡) may render as tofu in headless only.
**`create` (added 2026-11-26, agreed as the design of item 8d):** the Create home ("Your mechanisms") and the four
stages (Start, Mechanism, Teaching, Publish); the SN2 step can be drawn by clicking (`#start`, `#mech`, `#teach`,
`#publish` open a stage). It supersedes `editor.html` as the editor's design.
**`review` (added 2026-11-26, item 8e):** sign-in, a contributor's Your mechanisms and
Publish stage, the review queue, the review screen (only what changed, notes) and the owner's Users page
(`#signin`, `#contrib`, `#submit`, `#queue`, `#review`, `#users`); agreed 2026-11-26.

## 8. Process rules

- User's global protocol: **strict TDD** — plan (file stubs + test cases) → stubs + tests (Vitest)
  → red run → minimal implementation → refactor; do not report done until 0 failures. This applies to the **real build**
  (validator, schema, linter), not to throwaway HTML sketches.
- **Naming standard** (user, 2026-11-24): every name must be unambiguous to a reader new to that part of the code. The
  reference level is `aberki1234/eyring-uncertainty` `eyring.py` and RetrosynthWeb's
  `python/retro/transform_proposals/`. The rules are in the project `CLAUDE.md` ("Code conventions"). Terms are fixed
  in `docs/schema-design.md` §0.
- **Lint and complexity checks** (user, 2026-11-24), the same limits as RetrosynthWeb's: complexity ≤ 12, at most 6
  parameters, at most 40 statements, functions ≤ 50 lines, files ≤ 500 lines, import layers with no cycles. Since
  item 8.0 (no Python left) they are checked by ESLint (plus `tsc --strict`, `svelte-check`), dependency-cruiser
  (layers of `src/`) and Prettier (100 characters; `make format`); `make lint`, `make test`, `make check`.
- Documents meant for the user to read are written as **HTML**.
- Treat user details as private; don't send them to external services.

## 9. Open (not yet decided)

- The **JSON schema**, **Postgres schema** and misconception pattern syntax: `docs/schema-design.md` (2026-11-24),
  "mostly fine" per the user; the decisions in §4 are settled, and details may still be refined.
- Branding beyond the name and the mark (colours beyond the site's current palette). Name and domain decided
  2026-11-26: ArrowPush, `arrowpushing.com`. **Mark decided 2026-11-29:** one bold curved two-electron arrow with a
  full head on a rounded violet tile (`#5b4bdb`, white arrow); the favicon, the apple-touch icon and the header mark
  (in theme colours) all draw it from `src/learner/learnerSite/model/brandMark.ts`.
- Which exact reactions beyond the list above; authoring order of the first content set.
- **Curriculum roadmap (decided 2026-11-26):** `docs/curriculum.md` / `docs/curriculum.html` list the Learn tracks
  from first year to graduate synthesis case studies, with prerequisites, problem sets, the capabilities each needs and
  the authoring order (Foundations first). The items below are settled there, track by track, when each is drafted.
  **Revised 2026-11-29:** every track is live except A9; the next work, in order, is stereo questions on published
  reactions, then conditions shown prominently and the Concepts strand, then the Challenge tab, then single-electron
  transfer and transition metals (`docs/curriculum.md` "Next work"). **Revised 2026-12-05 (owner, for retention):**
  after the guided first session and keeping progress (§5), conditions shown prominently and then the **Challenge
  tab** come first, with several weeks banked before launch so new syntheses need not be assessed every week; stereo
  questions and the Concepts strand follow.
- Challenge details: **all settled 2026-12-05** (§1, "Master"; files in `docs/schema-design.md` §6.3); built the
  same day, with the choices in §1 "As built" for the owner to confirm. Launch needs 8+ weeks banked in
  `content/master/` and `content/masterQueue.json`.
- **Not planned (2026-11-29):** a retrosynthesis interface, drawing chair conformations, multiple-choice reagent
  questions, free drawing of products, energy diagrams.
- Tracks after "Electrophilic aromatic substitution" (e.g. Zaitsev versus Hofmann, kinetic versus thermodynamic enolates) and their
  problem sets. (Problem sets themselves were scoped on 2026-11-25: §1, §2, §5 "Learn".)
- Deferred features: whole-mechanism mode, learner accounts/leaderboards/sync, visual editor polish (v2).
- The phase-2 MCP server's detailed design (§6 "Drafting with an assistant").
