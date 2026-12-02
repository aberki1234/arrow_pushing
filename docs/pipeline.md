# ArrowPush — planned pipeline

> Candidate work, scored and ordered, as a to-do list. **Not agreed decisions**: an item moves into `docs/SPEC.md`
> (and `docs/spec.html`) only once the owner agrees it, and is ticked here when built. The human-readable copy is
> `docs/pipeline.html`; keep both in sync (each item's `done` flag in the HTML matches its box here).
> Drafted 2026-11-30 from a discussion of retention and sharing. Progress reviewed 2026-12-02.

**Value** (1–5): expected effect on week-1 return, the long-run cohort plateau, and how often learners send the site
to someone else. **Complexity** (1–5): engineering plus ongoing authoring, including new chemistry models. Both are
judgement calls. **Status**: *agreed* = in the spec (ticked once built); *new* = not in the spec; *deferred* = deferred in the
spec.

This order differs from the agreed "Next work" in `docs/curriculum.md` (stereo questions, conditions and Concepts,
Challenge, then single-electron transfer and transition metals): it puts organisation and sharing first.

## Scoreboard (readings kept local)

`docs/pipeline.html` opens with a scoreboard: each target in Targets (below) beside its latest reading, its Wilson
95% interval and a verdict (on target / below / not yet clear / too few to quote / no reading). The readings are
**not in the repository** (it is public): they live in `docs/pipeline-readings.local.js` (gitignored, `docs/*.local.js`),
copied by hand from the Weekly return page; `docs/pipeline-readings.example.js` shows the format. The owner's own
devices (`ownDevices`) are taken off each week's counts. Never copy readings into a tracked file.

## Where things stand (2026-12-02)

- **Built: 3 of 18** (#2, #3, #4), all of them Phase 1 (**3 of 7**), all on 2026-11-30: Share button (PR #37),
  shared-link counter (PR #42), custom decks with deck links and four starter decks (PR #45). Outside the pipeline
  the same day: account deletion and draft deletion in Create, starting materials by name.
- **The sharing loop is complete but unmeasured.** The counter went live 2026-11-30; no full week is measured yet,
  and every target needs 20+ devices behind a rate. Read the first full weeks before judging #1–#4.
- **Phase 1 has four items left, all cheap:** #6 agreed and ready; #5 is content now that starter decks exist; #1
  and #7 need the owner first.
- **Curriculum "Next work" has not moved:** stereo questions are on 4 of 251 published reactions; conditions shown
  prominently is unbuilt. Both orders put #6 next.
- **The weekly challenge (#8) is the long pole:** 8–12 problems banked before launch, so banking starts during
  Phase 1 to open with a university term.
- **Owner decisions waiting (4):** agree #1 and #5 into the spec; the Short's arrival field and which reaction it
  shows; the daily share line (#10).

## Milestones to tackle next (suggested by the assistant, for the owner to accept or reorder)

1. **M1 — Conditions at reading size:** #6. Agreed, value 3 · complexity 1, first in both orders; unblocks #8 and X2
   (#12). Done when every mode shows the conditions beside the reaction at reading size, on a phone too.
2. **M2 — A first visit with an end:** #1 guided first session (ending on a starter deck) and #5 course decks (more
   entries in `content/starterDecks.json`). Owner: agree both; pick the courses or chapters to map first. Done when a
   new visitor lands on Start here, finishes 3–4 reactions and is offered a deck. Watch cohort week 1.
3. **M3 — Outside inflow:** the `?via=short` arrival, then #7 (generator, then a week of posts), and #10. Owner:
   the arrival field, the Short's reaction, the daily share line. Done when Shorts are posting and the New devices
   table splits arrivals by kind.
4. **M4 — Challenge bank, in parallel:** author 8–12 problems for #8 with accepted alternative routes alongside
   M1–M3; build the route map, debrief, weekly calendar and archive once M1 is in. Launch with a term. Done when 8+
   weeks are banked and lint-clean and the tab is live for the term's first week.

After these: #9 once deck links are being sent; #11 and #12 as steady authoring between challenges; #13 and #14
while the challenge's main-group year runs.

## Phase 1 — Make it shareable and less daunting

Watch: cohort week 1, and the size of new cohorts. Target: cohort week 1 at 30%+; new learners per active learner
at 0.1+ a week (see Targets).

- [ ] **1. Guided first session** — new · value 4 · complexity 1
  - A "Start here" path for a first visit: three or four short reactions picked by level, ending on a visible result
    and a suggested deck or track to continue with.
  - Value: week-1 return depends on whether the first visit ends with a sense of progress; today a new visitor faces
    251 reactions, 29 tracks and the daily at once.
  - Complexity: a page and a choice of reactions; the engine and modes already exist.
  - Depends on: none. Pairs well with decks.
- [x] **2. Custom decks with share links** — agreed · value 5 · complexity 2
  - **Built 2026-11-30** (PR #45). **Agreed 2026-11-30** (SPEC §1 and §5, "Decks"; plan `docs/custom-decks.md`): prototype variant A, decks as a
    second view of Practice ("All reactions | My decks"), with starter decks. Prototype on the throwaway branch
    `prototype/custom-decks`.
  - Pick reactions into a named deck (from Practice, a track or a search); practise only that deck, with "7 of 12
    mastered" progress. The deck is encoded in the link, so sending it needs no server or account.
  - Value: turns a daunting library into a goal with an end, and gives learners something to send ("the CHEM2001
    week 5 mechanisms"). A lecturer or TA posting one deck can bring a whole class.
  - Complexity: selection UI, deck storage in progress, a link format, a deck page. Mastery, filters and practice runs
    are reused.
  - Depends on: none. Review stacks could later narrow to a deck.
- [x] **3. Share button on every reaction** — agreed · value 4 · complexity 1
  - **Built 2026-11-30** (PR #37; SPEC §5, "Share button"). Since item 4 its link carries `?via=share`.
  - A Share button on the step screen, there during a run and on the finished view, that copies the reaction's link
    to the clipboard and says "Link copied".
  - Value: the simplest way to make sharing a habit: one tap at the moment a learner finds a reaction interesting or
    hard. Decks, link previews and the daily result build on it.
  - Complexity: one button using the clipboard, with a fallback that selects the link text. On the daily, the link
    goes to today's daily, not to the reaction, so the hidden name isn't given away.
  - Depends on: none. Link previews make the copied link look better when pasted.
- [x] **4. Shared-link counter in the weekly ping** — agreed · value 3 · complexity 1
  - **Built 2026-11-30** (PR #42; SPEC §5, "Shared-link counter"). One more aggregate field on **every** ping:
    whether the device opened a shared link (`?via=share`) before its first check. Read on the Weekly return page's
    New devices table.
  - Value: without it there is no telling whether sharing works, or which initiative caused growth. Keeps the ping's
    no-identifier design.
  - Complexity: a flag in progress, one field in the ping, an arrival column in the counters (migration 0007), a New
    devices table on the Weekly return page, a line in the privacy note.
  - Depends on: share button. Changed the agreed weekly return ping, decided by the owner 2026-11-30.
- [ ] **5. Course and textbook decks** — new · value 4 · complexity 2
  - Ready-made decks matched to common course structures and textbook chapters (for example, by Clayden chapter),
    listed on a Decks page.
  - **Progress 2026-12-02:** the mechanism exists: four starter decks live on My decks, from
    `content/starterDecks.json`, checked by the catalogue build. Course decks are more of the same.
  - Value: students look for help with their course, not with "named reactions"; course-shaped decks are what
    lecturers link from a unit page.
  - Complexity: mostly content (mapping existing reactions to chapters); little code now that starter decks exist.
  - Depends on: custom decks (built).
- [ ] **6. Conditions shown prominently** — agreed · value 3 · complexity 1
  - The step screen shows the conditions beside the reaction at reading size (SPEC §3).
  - Value: every track gains, and the challenge format (conditions given, outcome hidden) relies on the conditions
    being read first.
  - Complexity: a layout change on the step screen.
  - Depends on: none. Before the challenge.
- [ ] **7. Daily mechanism Short** — new · value 4 · complexity 2 (generated; 4 if made by hand)
  - A short vertical video (YouTube Shorts, TikTok, Reels) each day: a mechanism shown step by step, the arrows
    appearing one step per beat, ending on "try it yourself" with a link to the site marked `?via=short`.
  - Value: raises the **outside inflow** I, which is what sets the audience's size while R = g × L is below 1
    (see Targets, "Audience model"): active devices ≈ I × L ÷ (1 − R), so each arrival from a Short becomes about
    1 ÷ (1 − R) learners once sharing is counted (about 1.4–3 at the targets). Word of mouth alone is too slow at
    today's numbers. A viewer also gets something ready to send, which helps g a little.
  - Complexity: **generated from the published reaction files**, not made by hand: the site's own drawing (the
    scheme and arrows the step screen uses) rendered frame by frame (a headless browser, then ffmpeg), one step per
    beat, a caption, an optional voice-over. The daily calendar already picks a reaction each day. Ongoing cost:
    choosing, checking and posting each day (can be batched and scheduled a week ahead).
  - First step: **a `?via=short` arrival**, so a Short's inflow is counted apart from shared links (one more
    arrival value and one more column on the New devices table). Without it, a Short's effect can't be told apart
    from sharing and better retention.
  - Depends on: shared-link counter (built). Changes the agreed ping (its flag becomes an arrival kind): needs the
    owner's decision.

## Phase 2 — Give people a reason to come back weekly

Watch: weekly return rate; the plateau at weeks 8–12. Target: weekly return rate at 55%+; weeks 8–12 flat at 10%+.

- [ ] **8. Weekly synthesis challenge** — agreed · value 5 · complexity 4
  - The agreed Challenge tab (SPEC §1, `docs/curriculum.md` "Challenges"): one graduate problem a week, as a synthesis
    route map or a mechanism puzzle week, with daily scoring, a debrief and an archive.
  - Value: a weekly cadence matches the "active week" in the return metric exactly, and a synthesis "problem of the
    week" is already a tradition in research groups, so it gets passed around.
  - Complexity: route map, debrief, weekly calendar and archive; a problem authored every week, with accepted
    alternative routes (with only the conditions shown, graduate learners draw more reasonable alternatives). Bank
    8–12 weeks before launch.
  - Depends on: conditions shown prominently. Transition metals by year two.
- [ ] **9. Link previews for shared reactions and decks** — new · value 4 · complexity 3
  - A shared reaction or deck link shows the starting structure and the title when pasted into a chat: a static page
    per reaction with preview tags and a pre-rendered image.
  - Value: shared links get tapped far more often when they show something.
  - Complexity: build-time pages and images for every published reaction; deck links need a generic image, because a
    deck in the link isn't known at build time.
  - Depends on: share button; decks (for deck links).
- [ ] **10. A shareable daily result** — new · value 3 · complexity 1
  - The Share button on the finished daily copies a plain line with the score ("ArrowPush daily, 30 Nov: 7 / 9") as
    well as the link; no emoji grid.
  - Value: the daily is the most game-like mode; a low-key share brings friends in to try the same puzzle.
  - Complexity: a line of text on the share button.
  - Depends on: share button. Reverses the 2026-11-26 removal of the share line: needs the owner's decision.

## Phase 3 — Widen the chemistry

Watch: new cohorts from graduate students; keeping the challenge supplied in year two. Target: hold the phase 1 and 2
targets while cohorts grow.

- [ ] **11. Stereo questions on published reactions** — agreed · value 2 · complexity 2
  - Add stereo questions reaction by reaction, then the X1 track (curriculum "Next work", item 1).
  - **Progress 2026-12-02:** 4 of 251 published reactions have one.
  - Value: depth and correctness for existing learners; little effect on return or sharing.
  - Complexity: the validator is done (2026-11-28); the cost is authoring across 14 tracks.
  - Depends on: none.
- [ ] **12. Concepts strand (X1–X4)** — agreed · value 3 · complexity 3
  - Cross-cutting tracks: stereochemistry, conditions, disconnections and similar.
  - Value: fills the gap between knowing reactions and reasoning about them, which is what exams test.
  - Complexity: four new tracks of content.
  - Depends on: stereo questions (X1), conditions shown prominently (X2).
- [ ] **13. Single-electron transfer** — agreed · value 2 · complexity 3
  - An electron as a reagent (Na/NH₃, Li, SmI₂, DDQ): radical anions and SET steps drawn with fish-hooks.
  - Value: completes Birch, SmI₂ and PMB removal in C5 and A7; won't change retention by itself.
  - Complexity: extends the state model and arrow application with electrons as reagents.
  - Depends on: none.
- [ ] **14. Transition metal catalysis** — agreed · value 4 · complexity 5
  - Pd, Cu, Ru, Rh, Ni and more, with an electron-counting model so oxidative addition, migratory insertion and
    reductive elimination can be drawn and checked.
  - Value: reaches graduate students and organometallics courses, opens C3–C5, A4, A7 and A9, and keeps the challenge
    supplied after its main-group year. Interactive arrow-pushing for catalytic cycles is rare.
  - Complexity: a new chemistry model (oxidation state, d-electron count, 16/18 electrons, hapticity, ligand
    exchange). Textbooks draw these steps inconsistently with curved arrows, so what counts as correct is itself
    design work. Start while the challenge's main-group year runs.
  - Depends on: single-electron transfer first, per the curriculum.

## Later — not scheduled

- [ ] **15. Installable app** — new · value 2 · complexity 2
  - A web app manifest and an offline cache so the site can be added to a phone's home screen.
  - Value: a home-screen icon helps daily-puzzle habits a little; most return value comes from content.
  - Complexity: a manifest and a service worker for the static site.
- [ ] **16. Excited states** — agreed · value 2 · complexity 3
  - hν as a step: an excited state or triplet diradical drawn as a state (A8).
  - Value: photochemistry is a small part of most courses.
  - Complexity: new state kinds in the model and drawing.
- [ ] **17. Whole-mechanism mode** — deferred · value 3 · complexity 4
  - Draw the arrows for several steps at once before checking, or join reactions into one run.
  - Value: closer to exam conditions for advanced learners; the step-by-step mode serves most needs.
  - Complexity: validation across several steps without intermediate feedback; new feedback design.
- [ ] **18. Learner accounts and sync** — deferred · value 2 · complexity 5
  - Sign-in so progress follows a learner across devices; leaderboards would build on it.
  - Value: fixes the phone-plus-laptop double count, but works against the no-cookie, no-banner design, and sign-up
    friction lowers first-visit conversion. Export and import already cover moving devices.
  - Complexity: server-side progress, sign-in for learners, privacy and deletion, consent.

## Things to settle

- **Hidden outcome in the challenge** is already how the engine works (the product is never shown before a run in any
  mode). The real cost is authoring accepted alternative routes.
- **Decks versus Learn versus Review stacks**: three ways to organise content can confuse. Keep decks as "your own
  list or your course's list", and let Review's "Only review" chips narrow to a deck.
- **The shared-link counter**: decided 2026-11-30 (SPEC §5): on every ping, any shared link opened before the first
  check counts; privacy note updated.
- **The daily share** reverses the 2026-11-26 removal of the emoji share line; the suggestion is a plain line and a
  link, not the emoji grid.
- **The Short and the daily**: a Short must not give away the day's daily. The suggestion: each Short walks
  through **yesterday's** daily (already revealed) and ends on today's starting material and conditions as a
  teaser, linking to `#/daily?via=short` (the mark in the query, as `?via=share`). The alternative, a different
  reaction shown only up to its first step and linking to that reaction, keeps the daily out of it entirely.
- **The arrival field**: the ping's `arrivedThroughSharedLink` (true/false) would become a first-arrival kind
  (`shared_link`, `short`, `other`): which mark the device opened first before its first check.
- **Small numbers**: any rate with fewer than 20 devices behind it is noise (about ±20 points).

## Targets

Read from the Weekly return page (SPEC §5). Proposed, not agreed: judgement calls from typical consumer and education
apps, to be revised once a full university term of cohorts exists. A target counts as met only when the rate's
denominator is 20 devices or more and the Wilson interval's lower end clears the target's lower end. Compare cohorts
from the same point in the university year.

**Healthy cohort retention** (share of a `firstPlayedWeek` cohort active in week N since; the cohort retention table):

| Measure | Healthy | Strong | Target | Where to read it |
|---|---|---|---|---|
| Cohort week 1 | 25–35% | 40%+ | 30%+ | Cohort retention, column 1 |
| Cohort week 4 | 15–20% | 25%+ | 18%+ | Cohort retention, column 4 |
| Cohort weeks 8–12 | flat at 10%+ | flat at 15%+ | flat at 10%+ (no fall from week 8 to 12) | Cohort retention, columns 8–12 |
| Weekly return rate | 50–60% | 70%+ | 55%+ | Weekly return, return rate |
| Quick ratio | above 1 | 2+ | above 1 | (new + returning after a gap) ÷ lost, worked out by hand from the weekly return table |

The plateau matters most: a cohort curve that keeps falling after week 8 means no lasting habit, whatever week 1 says.

**Increase per user** (new learners each active learner brings in): new devices whose ping says they arrived
through a shared link (opened before their first check) in week W, ÷ devices active in week W. Read from the
Weekly return page's **New devices** table (item 4, built 2026-11-30): its "Per active device" and "Share of new"
columns. Weeks before it went live are not measured.

| Measure | Healthy | Strong | Target |
|---|---|---|---|
| New learners per active learner, per week | 0.05–0.1 | 0.2+ | 0.1+ |
| Share of a week's new cohort arriving through a shared link | 20–30% | 50%+ | 30%+ |

At 0.1 a week, ten active learners bring in one new learner each week; with week-1 retention at 30%, sharing then
adds steadily to the base without being viral (viral would need each learner to bring in more than one over their
time on the site). It understates sharing: a link sent and opened by someone who already uses the site, or opened
without an attempt, does not count.

**Audience model** (when the audience sustains itself). With g = new learners through a shared link per active
learner per week and L = the average number of active weeks per new learner (the area under the cohort retention
curve, weeks 0, 1, 2, … added up), the new learners each week are g × (everyone active), and everyone active is past
cohorts weighted by retention. Each learner brings in, over their time on the site,

  **R = g × L** new learners.

- **R ≥ 1**: the audience sustains itself with no outside inflow. Retention and sharing trade one for one.
- **R < 1** (now): with an outside inflow of I new learners a week (search, lecturers, Shorts), it settles at
  I ÷ (1 − R) new learners a week and **active ≈ I × L ÷ (1 − R)**. L counts twice (in the numerator and inside R),
  so better retention pays whatever the inflow.
- **Reading R**: at steady state the "Share of new" column estimates R directly (shared-link arrivals are
  g × L × N of N new learners). While the audience grows fast it reads low.

At the retention targets above (week 1 at 30%, week 4 at 18%, flat at 10% from week 8):

| Tail after week 12 | L (active weeks per learner) | g for R = 1 | R at g = 0.1 |
|---|---|---|---|
| None (stops at week 12) | about 2.9 | 0.35 | 0.29 |
| 10% kept to week 26 (a semester) | about 4.3 | 0.23 | 0.43 |
| 10% kept to week 52 (a year) | about 6.9 | 0.15 | 0.69 |

So the targets are not self-sustaining: at g = 0.1 it would take L ≥ 10 (about 17% of each cohort active every
week for a year). Plan on a steady outside inflow (item 7) multiplied 1.4–3× by sharing, and work on retention (L)
regardless. The summer break cuts the tail, so judge R within one university year (the semester row). It counts
devices, as g does; shared links only, so word of mouth by other means makes the true R higher.
