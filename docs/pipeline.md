# ArrowPush — planned pipeline

> Candidate work, scored and ordered, as a to-do list. **Not agreed decisions**: an item moves into `docs/SPEC.md`
> (and `docs/spec.html`) only once the owner agrees it, and is ticked here when built. The human-readable copy is
> `docs/pipeline.html`; keep both in sync (each item's `done` flag in the HTML matches its box here).
> Drafted 2026-11-30 from a discussion of retention and sharing. Progress reviewed 2026-12-02. **Reordered for
> retention 2026-12-05** (owner): keep the learners who arrive first, then the weekly challenge, then outside inflow.
> Item numbers are fixed (they are quoted in the spec and in pull requests); new items take the next free number.

**Value** (1–5): expected effect on week-1 return, the long-run cohort plateau, and how often learners send the site
to someone else. **Complexity** (1–5): engineering plus ongoing authoring, including new chemistry models. Both are
judgement calls. **Status**: *agreed* = in the spec (ticked once built); *new* = not in the spec; *deferred* = deferred in the
spec.

The curriculum's "Next work" (`docs/curriculum.md`) was reordered to match on 2026-12-05: conditions and the
Challenge tab before stereo questions and the Concepts strand.

## Scoreboard (readings kept local)

`docs/pipeline.html` opens with a scoreboard: each target in Targets (below) beside its latest reading, its Wilson
95% interval and a verdict (on target / below / not yet clear / too few to quote / no reading). The readings are
**not in the repository** (it is public): they live in `docs/pipeline-readings.local.js` (gitignored, `docs/*.local.js`),
copied by hand from the Weekly return page; `docs/pipeline-readings.example.js` shows the format. The owner's own
devices (`ownDevices`) are taken off each week's counts. Never copy readings into a tracked file.

## Where things stand (2026-12-05)

- **The owner put retention first (2026-12-05).** New devices arrived faster in week 49 than in week 48, and the
  first week-1 return reading (the week 48 cohort into week 49) is in the healthy range but too few devices to call
  against the target (the local scoreboard has the numbers). By the audience model, active ≈ I × L ÷ (1 − R): L, the
  weeks each learner stays, counts twice, so keeping learners pays whatever the inflow. The week 49 cohort's week-1
  return is read in week 50.
- **Agreed 2026-12-05:** #1 guided first session and #19 keeping progress (SPEC §5). Then the weekly synthesis
  challenge (#8), with weeks banked so new syntheses need not be assessed every week for a while.
- **Built: 3 of 22** (#2, #3, #4, all 2026-11-30): the sharing loop is in place and the shared-link counter is live;
  read its New devices table before judging them.
- **Measurement caveat (#19):** a learner who first opened the site in an app's own browser (Reddit and similar),
  or whose iPhone Safari cleared the site after 7 days, comes back as a "new" device. Until #19 is built, some new
  devices are returning learners, and week-1 return reads low.
- **Owner decisions waiting:** the plan for #1 (the levels offered, the reactions for each, which deck it ends on);
  which syntheses to bank first (the challenge's details were all agreed 2026-12-05, SPEC §1 "Master"); the courses for #5; the Short's arrival field and reaction (#7); the
  daily share line (#10).

## Milestones to tackle next (agreed order 2026-12-05)

1. **M1 — Keep the learners who arrive:** #1 guided first session and #19 keeping progress. Both agreed, value 4
   and 3, complexity 1 each. A short plan for each first (like `docs/custom-decks.md`), then test first. Done when a
   new visitor lands on Start here, finishes 3–4 reactions and is offered a deck; an app's own browser shows the
   "open in your browser" notice; storage is kept where the browser allows it without a prompt. Watch cohort week 1.
   #23 feedback from the site (agreed 2026-12-06) joins M1: learners can report a wrong mechanism without leaving.
2. **M2 — The weekly challenge:** #6 conditions shown prominently (a layout change; the challenge needs it), then
   #8. Bank 8–12 problems with accepted alternative routes (banking can start alongside M1), then build the route
   map, debrief, weekly calendar and archive. Owner: the remaining details and the first syntheses; the launch week.
   Done when 8+ weeks are banked and lint-clean and the Master tab is live. Watch weekly return and weeks 8–12.
3. **M3 — A reason for the next visit:** #20 the next visit named, #21 calendar reminder, #22 weekly streak (unless
   the challenge settles it), #15 installable app, #5 course decks. Each is cheap; together they give every visit an
   end that points at the next one.
4. **M4 — Outside inflow:** the `?via=short` arrival, then #7 (generator, then a week of posts), #10 and #9. Owner:
   the arrival field, the Short's reaction, the daily share line. Done when Shorts are posting and the New devices
   table splits arrivals by kind.

After these: #11 and #12 as steady authoring between challenge banks; #13 and #14 while the challenge's main-group
year runs.

## Phase 1 — Keep the learners who arrive

Watch: cohort week 1. Target: cohort week 1 at 30%+ (see Targets).

- [x] **1. Guided first session** — agreed · value 4 · complexity 1
  - **Agreed 2026-12-05** (SPEC §5, "Guided first session"). **Plan decided 2026-12-05:** `docs/first-visit.md`
    (with #19): a tutorial reaction first, then a level and three reactions; tried as a mockup before the build.
  - A "Start here" path for a first visit: three or four short reactions picked by level, ending on a visible result
    and a suggested deck or track to continue with.
  - Value: week-1 return depends on whether the first visit ends with a sense of progress; today a new visitor faces
    251 reactions, 29 tracks and the daily at once.
  - Complexity: a page and a choice of reactions; the engine and modes already exist.
  - Depends on: none. Ends on a starter deck (#2, built).
- [x] **19. Keeping progress** — agreed · value 3 · complexity 1
  - **Agreed 2026-12-05** (SPEC §5, "Keeping progress"). **Plan 2026-12-05:** `docs/first-visit.md` (with #1).
  - **Built 2026-12-05.** Open: Reddit joins the app-browser list only if the owner's Android check shows it is
    recognisable and keeps separate storage.
  - A notice in an app's own browser (Reddit, Discord, Instagram and similar: separate storage) suggesting the
    learner open the site in their browser to keep their progress; `navigator.storage.persist()` where it shows no
    prompt; on iPhone and iPad, once there is progress, a suggestion to add the site to the Home Screen (Safari
    clears a site's storage after 7 days of use without a visit; Home Screen sites are exempt).
  - Value: a learner who loses their progress loses their streak, mastery and Review items, the things that bring
    them back, and is counted as a new device, so week-1 return also reads low.
  - Complexity: detecting the in-app browsers that can be recognised, one call, two small notices. Check on a device
    whether a Home Screen copy on iOS starts with empty storage; if so, pair the suggestion with export and import.
  - Depends on: none. Pairs with #15.
- [ ] **23. Feedback from the site** — agreed · value 3 · complexity 2
  - **Agreed 2026-12-06** (SPEC §5, "Feedback form"). **Plan 2026-12-06:** `docs/feedback-form.md`.
  - A Feedback button and a "Report a problem with this reaction" link open a form (type, message, optional
    screenshot, the reaction attached); the server saves the report and opens a public GitHub issue labelled
    `needs-triage`, as SynthWriter does; the owner sees reports and screenshots on a Feedback page in Create.
  - Value: learners who hit a wrong mechanism or a bug can say so without a GitHub account, so content errors that
    push them away get fixed sooner; a learner whose report is answered has a reason to come back.
  - Complexity: an anonymous route with a rate limit and a daily issue cap, one table, a form, an owner page, two
    skills.
  - Depends on: none.

## Phase 2 — Give people a reason to come back weekly

Watch: weekly return rate; the plateau at weeks 8–12. Target: weekly return rate at 55%+; weeks 8–12 flat at 10%+.

- [x] **6. Conditions shown prominently** — agreed · value 3 · complexity 1
  - The step screen shows the conditions beside the reaction at reading size (SPEC §3). **Built 2026-12-05:** the
    cards' scheme above the canvas (prototype variant A), fitted so the whole reaction is on a phone's screen.
  - Value: every track gains, and the challenge format (conditions given, outcome hidden) relies on the conditions
    being read first.
  - Complexity: a layout change on the step screen.
  - Depends on: none. Before the challenge.
- [ ] **8. Weekly synthesis challenge** — agreed · value 5 · complexity 4
  - The agreed Challenge tab (SPEC §1, `docs/curriculum.md` "Challenges"): one graduate problem a week, as a synthesis
    route map or a mechanism puzzle week, with daily scoring, a debrief and an archive.
  - **Next after M1 (owner, 2026-12-05):** new content every week and a steady reason to come back. Bank 8–12 weeks
    before launch, so the owner need not assess a new synthesis every week for a while; top the bank up a batch at a
    time.
  - Value: a weekly cadence matches the "active week" in the return metric exactly, and a synthesis "problem of the
    week" is already a tradition in research groups, so it gets passed around.
  - Complexity: route map, debrief, weekly calendar and archive; a problem authored every week, with accepted
    alternative routes (with only the conditions shown, graduate learners draw more reasonable alternatives).
  - Depends on: conditions shown prominently. Transition metals by year two.
  - **Code built 2026-12-05** (the Master tab: files, `lint-master`, the catalogue's frozen weeks, the route map, Your
    run, debrief, streak strip, Archive; SPEC §1 "Master"). Ticked once 8+ weeks are banked in `content/master/` and
    the tab is live.
- [ ] **20. The next visit named** — new · value 4 · complexity 1
  - Every finished view, and Home, says what is next and when: "2 reviews due Tuesday", the track's Next up, the next
    daily, the challenge's next week.
  - Value: a visit that ends pointing at a day and a thing to do is more likely to be followed by another.
  - Complexity: the schedule, Next up and the daily countdown already exist; one line on the finished view and Home.
  - Depends on: none; richer once #8 is live.
- [ ] **21. Calendar reminder** — new · value 3 · complexity 1
  - "Remind me" downloads a repeating calendar event (`.ics`): the daily puzzle at a chosen time, or a weekly review
    or challenge slot, linking back to the site.
  - Value: the only reminder that fits the no-account, no-identifier design; the learner's own calendar does the
    reminding.
  - Complexity: a small file built on the device; nothing on the server.
  - Depends on: none.
- [ ] **22. Weekly streak** — new · value 3 · complexity 1
  - A streak of active weeks (a week with any finished run), shown beside the daily streak; gentler than a daily
    streak, and the same "active week" the return metric counts.
  - Value: rewards exactly the habit the targets measure, without punishing a missed day.
  - Complexity: worked out from the stored runs, like the daily streak. The challenge's own weekly streak was
    settled 2026-12-05 (SPEC §1 "Master": weeks whose challenge was finished in time); this item is the broader
    streak of any active week, and may reuse its strip.
  - Depends on: none.
- [ ] **15. Installable app** — new · value 3 · complexity 2
  - A web app manifest and an offline cache so the site can be added to a phone's home screen.
  - **Gained from #19 (owner, 2026-12-05):** the iPhone "Add to Home Screen" suggestion, with a way to move
    progress into the Home Screen app; built once someone can test it on an iPhone.
  - Value: raised from 2 on 2026-12-05: on iPhone a Home Screen site keeps its storage (#19), and a home-screen icon
    helps daily and weekly habits.
  - Complexity: a manifest and a service worker for the static site.
  - Depends on: none. Pairs with #19.
- [ ] **5. Course and textbook decks** — new · value 4 · complexity 2
  - Ready-made decks matched to common course structures and textbook chapters (for example, by Clayden chapter),
    listed with the starter decks.
  - **Progress 2026-12-02:** the mechanism exists: four starter decks live on My decks, from
    `content/starterDecks.json`, checked by the catalogue build. Course decks are more of the same.
  - Value: a goal with an end that matches what students are studying now; course-shaped decks are also what
    lecturers link from a unit page.
  - Complexity: mostly content (mapping existing reactions to chapters); little code now that starter decks exist.
  - Depends on: custom decks (built).

## Phase 3 — Bring more people in

Watch: the size of new cohorts; the New devices table. Target: new learners per active learner at 0.1+ a week.

- [x] **2. Custom decks with share links** — agreed · value 5 · complexity 2
  - **Built 2026-11-30** (PR #45). **Agreed 2026-11-30** (SPEC §1 and §5, "Decks"; plan `docs/custom-decks.md`):
    prototype variant A, decks as a second view of Practice ("All reactions | My decks"), with starter decks.
  - Pick reactions into a named deck; practise only that deck, with "7 of 12 mastered" progress. The deck is encoded
    in the link, so sending it needs no server or account.
  - Value: turns a daunting library into a goal with an end, and gives learners something to send. A lecturer or TA
    posting one deck can bring a whole class.
  - Depends on: none. Review stacks could later narrow to a deck.
- [x] **3. Share button on every reaction** — agreed · value 4 · complexity 1
  - **Built 2026-11-30** (PR #37; SPEC §5, "Share button"). Since item 4 its link carries `?via=share`.
  - Value: one tap at the moment a learner finds a reaction interesting or hard. Decks, link previews and the daily
    result build on it.
- [x] **4. Shared-link counter in the weekly ping** — agreed · value 3 · complexity 1
  - **Built 2026-11-30** (PR #42; SPEC §5, "Shared-link counter"): whether the device opened a shared link
    (`?via=share`) before its first check, on every ping. Read on the Weekly return page's New devices table.
  - Value: without it there is no telling whether sharing works, or which initiative caused growth.
- [ ] **7. Daily mechanism Short** — new · value 4 · complexity 2 (generated; 4 if made by hand)
  - A short vertical video (YouTube Shorts, TikTok, Reels) each day: a mechanism shown step by step, the arrows
    appearing one step per beat, ending on "try it yourself" with a link to the site marked `?via=short`.
  - Value: raises the **outside inflow** I, which sets the audience's size while R = g × L is below 1 (see Targets,
    "Audience model"): each arrival from a Short becomes about 1 ÷ (1 − R) learners once sharing is counted.
  - Complexity: **generated from the published reaction files**: the site's own drawing rendered frame by frame (a
    headless browser, then ffmpeg), one step per beat, a caption, an optional voice-over. Ongoing cost: choosing,
    checking and posting (batched a week ahead).
  - First step: **a `?via=short` arrival**, so a Short's inflow is counted apart from shared links.
  - Depends on: shared-link counter (built). Changes the agreed ping (its flag becomes an arrival kind): needs the
    owner's decision.
- [ ] **10. A shareable daily result** — new · value 3 · complexity 1
  - The Share button on the finished daily copies a plain line with the score ("ArrowPush daily, 30 Nov: 7 / 9") as
    well as the link; no emoji grid.
  - Value: the daily is the most game-like mode; a low-key share brings friends in to try the same puzzle.
  - Complexity: a line of text on the share button.
  - Depends on: share button. Reverses the 2026-11-26 removal of the share line: needs the owner's decision.
- [ ] **9. Link previews for shared reactions and decks** — new · value 4 · complexity 3
  - A shared reaction or deck link shows the starting structure and the title when pasted into a chat: a static page
    per reaction with preview tags and a pre-rendered image.
  - Value: shared links get tapped far more often when they show something.
  - Complexity: build-time pages and images for every published reaction; deck links need a generic image.
  - Depends on: share button; decks (for deck links).

## Phase 4 — Widen the chemistry

Watch: new cohorts from graduate students; keeping the challenge supplied in year two. Target: hold the phase 1 and 2
targets while cohorts grow.

- [ ] **11. Stereo questions on published reactions** — agreed · value 2 · complexity 2
  - Add stereo questions reaction by reaction, then the X1 track (curriculum "Next work", item 3 since 2026-12-05).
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
    supplied after its main-group year.
  - Complexity: a new chemistry model (oxidation state, d-electron count, 16/18 electrons, hapticity, ligand
    exchange); what counts as correct is itself design work. Start while the challenge's main-group year runs.
  - Depends on: single-electron transfer first, per the curriculum.
  - **First piece agreed 2026-12-05 ("option B")**, ahead of single-electron transfer because Master's
    periplanone-B week needs it: d electrons kept as nonbonding electrons, an 18-electron limit for the d-block, Cu
    and Cr, oxidative addition and reductive elimination drawn with curved arrows, a dⁿ label and the oxidation
    state on the metal. Plan: `docs/transition-metals.md`.

## Later — not scheduled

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
    friction lowers first-visit conversion. Export and import already cover moving devices; #19 covers the commoner
    losses.
  - Complexity: server-side progress, sign-in for learners, privacy and deletion, consent.
  - Not planned with it: push notifications or email reminders (both need a stored identifier); #21 reminds without
    one.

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
  A YouTube channel may follow to go with the weekly challenge (owner, 2026-12-05), so allow a `youtube` kind too.
- **Small numbers**: any rate with fewer than 20 devices behind it is noise (about ±20 points).
- **"New" devices that are returning learners** (#19): an app's own browser and Safari's 7-day clearing make a
  returning learner look new, so new cohorts read too large and week-1 return too low until #19 is built.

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
