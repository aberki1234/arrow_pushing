# Guided first session and keeping progress (pipeline items 1 and 19): plan

> **Status: a proposal for the owner** (2026-12-05). Both items are agreed in outline (SPEC §5, "Guided first
> session" and "Keeping progress"); this page settles the details. Nothing here is agreed until the owner answers §8,
> and the answers then go into the spec. Human copy: `docs/first-visit.html`. Where this page and the spec differ, the
> spec wins.

Both items serve one milestone (pipeline M1, "Keep the learners who arrive"): a first visit that ends with a sense of
progress, and progress that is still there when the learner comes back. Measured by cohort week 1 (see §7).

## 1. Start here: what it adds (item 1)

A first-time visitor today lands on Home: a hero with "Today's puzzle" and "Practice mode", then the daily card, Learn,
Practice and Progress, with 251 reactions and 29 tracks behind them. **Start here** gives them a short path with an
end instead:

1. **Pick a level**: "Where are you with organic chemistry?" with three answers and "Not sure":
   - **Starting out** (first year) → Foundations;
   - **Second year** → Core;
   - **Final year or beyond** → Advanced and Graduate;
   - **Not sure** → Starting out.
   The levels are the curriculum's (`CurriculumLevel`: foundations, core, advanced; graduate is folded into advanced).
2. **Play four short reactions** chosen for that level, one after another, with the practice rules (unlimited
   attempts, free hints): the first is one step at tier ●○○ so it ends in a success, and the four together show the
   range of the level. The step screen shows a breadcrumb ("Start here · 2 of 4") and the finished view has **Next**
   (as "Next in deck" does), and "Skip this one".
3. **The end**: a page that shows what the learner did and gives one next step (§2).

Start here reuses what exists: practice runs (mode `practice`, no new run mode, counted everywhere: mastery, Review,
the weekly ping), the step screen, the deck breadcrumb and "Next in deck" on the finished view, starter decks and
tracks as the place to go next.

### The paths (draft; the owner revises them as content)

From the opening problem sets of each level's tracks, 1–2 steps each, the first at tier 1, mixed types:

| Level | Reactions in order (track, tier, steps) | Ends on |
|---|---|---|
| Starting out | `hydroxide-and-hydronium` (F1, ●○○, 1) · `sn2-hydroxide-bromomethane` (F2, ●○○, 1) · `e2-2-bromopropane-ethoxide` (F3, ●○○, 1) · `propene-and-hbr` (F4, ●○○, 2) | starter deck "Substitution or elimination?"; track F1 Curved arrows |
| Second year | `butadiene-and-ethene-diels-alder` (C8, ●○○, 1) · `base-catalysed-enolisation-of-acetone` (C1, ●●○, 2) · `methoxide-and-2-4-dinitrochlorobenzene` (C4, ●●○, 2) · `radical-bromination-methane` (C7, ●●○, 2) | starter deck "Enolates in one week"; track C1 Enols and enolates |
| Final year or beyond | `simmons-smith-cyclopropanation` (A4, ●●○, 1) · `alder-ene-reaction` (A8, ●●○, 1) · `tiffeneau-demjanov-ring-expansion` (C6, ●●○, 2) · `wittig-methylenation-cyclohexanone` (A4, ●●●, 2) | starter deck "Named reactions for finals"; track G1 Robinson's tropinone |

## 2. The end of Start here

One page, `#/start/<level>/done`, reached from the last reaction's finished view:

- **What you did**: each reaction's title with its tiles (✓ ~ ✕), and a line: "11 arrows drawn, 8 first try".
- **What you've got**: reactions now mastered ("2 mastered"); if a mistake was made, the Review line it created:
  "1 past mistake will come back to you on Tuesday in Review" (the Review schedule already makes this item; the page
  only names it). This is the first reason to return, so it is said plainly.
- **One next step**, the level's starter deck as the main button ("Carry on: Substitution or elimination? · 8
  reactions"), the level's track as a second link, and "A new daily puzzle every day" with the time to the next one.
- **Keeping your progress** (item 19, §4): "Your progress is saved in this browser on this device" with the suggestions
  that apply to the learner's browser.

## 3. Where Start here is offered

- **Home, for a device with no finished run**: the hero's main button becomes **Start here** ("4 short reactions · about
  5 minutes"), and "Today's puzzle" becomes the second button. Once any run is finished, Home is as today.
- **Always, quietly**: a "New here? Start here" link on Learn's track list and at the foot of Practice, so a learner
  who skipped it, or a lecturer showing the site, can find it.
- **Not** on arrival through a shared link: someone sent a reaction, a deck or the daily plays that. Their finished
  view may offer "New here? Start here" as a quiet link.

Start here is not remembered: the address carries the level and the reaction (`#/start/<level>/<slug>`), so nothing
new is stored in progress. A learner who leaves halfway finds the usual Home on their next visit, with Continue
practising on it.

## 4. Keeping progress: what it adds (item 19)

Progress lives only in `localStorage`. Two common cases lose it:

- **An app's own browser.** A link tapped in Reddit, Instagram, Facebook, Messenger, TikTok, Snapchat, LinkedIn and
  similar often opens inside the app, with storage apart from the learner's usual browser. Progress made there is not
  in Safari or Chrome when the learner comes back, and the weekly ping counts them as a new device. Some of these can
  be recognised from the browser's user agent (Facebook, Messenger and Instagram add `FBAN`/`FBAV`/`Instagram`; TikTok,
  Snapchat, LinkedIn and Line add their own marks). Some cannot: an app that opens links in Safari's "view controller"
  on iOS looks exactly like Safari, and its storage is still the app's own. Which apps do what is checked on real
  phones before the list is written (§6, step 7).
- **Safari on iPhone and iPad** deletes all of a site's script-written storage (`localStorage` included) after 7 days
  of Safari use without visiting the site. Web apps on the Home Screen are exempt. A learner who misses a week comes
  back to nothing.

The site does four things, none sending anything anywhere (the user agent is read on the device only):

1. **A notice in a recognised app browser**: a slim bar, not a dialog, from the first page: "You're in Instagram's
   browser. Progress saved here stays here: open ArrowPush in your own browser to keep it." with **Copy link** and, on
   Android, **Open in Chrome** (an `intent://` link, which most Android app browsers hand to Chrome). Dismissible; it
   comes back once, on the first finished view.
2. **Ask the browser to keep the storage**: `navigator.storage.persist()`, called once after the first finished run,
   only in browsers where it never shows a prompt (Chromium-based ones grant or refuse silently; Firefox asks the user,
   so it is not called there; Safari checked on a device).
3. **On iPhone and iPad (Safari, not already on the Home Screen)**: a suggestion to add ArrowPush to the Home Screen,
   with the two taps it takes (Share ⎙, then Add to Home Screen). See §5 for the catch and when it is shown.
4. **One line for everyone** on the first finished view and the end of Start here: "Your progress is saved in this
   browser on this device. Bookmark arrowpushing.com to come back to it." This covers the browsers that cannot be
   recognised.

The About page's privacy note gains a sentence: the site reads the browser's name on the device to show these
notices, and sends nothing.

## 5. The Home Screen catch (to check before step 8)

A web app opened from the iOS Home Screen has had **its own storage, apart from Safari's**. If that is still so, adding
the site to the Home Screen starts the learner from zero, so the suggestion is worth most when there is little to lose:

- **Recommended:** show it at the end of Start here and on the first finished view (little progress yet), not to a
  learner with weeks of runs; to them, show it only beside export and import ("Move your progress: Export here, then
  Import in the Home Screen app").
- Without a web app manifest (item 15, not built), an icon added to the Home Screen may open in Safari itself rather
  than as an app, and then it shares Safari's storage and the 7-day rule. Item 15's manifest makes it open as an app,
  exempt. So item 19's step (3) is best built **with** the manifest part of item 15, or after a device check shows
  what happens without it.

Both points are checked on an iPhone before step 8 of the build; the result is recorded here.

## 6. Build order (strict TDD, as every build item)

1. The owner's answers (§8) into SPEC §5 and `spec.html`; terms in `docs/schema-design.md` §0 (**Start here path**:
   a level's short ordered list of reactions for a first visit; **app browser**: a browser inside another app, with
   its own storage).
2. **Content**: `content/startHere.json` (`schema/startHere.schema.json`: per level a slug list, the starter deck and
   the track it ends on), hand-written; checked and copied into `catalogue.json` as `startHerePaths` by the catalogue
   build (an unknown reaction, deck or track refuses the build), like starter decks. New folder
   `core/startHereFiles/` (schema and types) beside `starterDeckFiles/`.
3. **Logic**, new folder `learner/startHere/`: the path for a level, the next reaction (skipping one that left the
   catalogue), the end page's summary from the stored runs (tiles, arrows and first tries since the path began, the
   mastered count, the Review item made and its day).
4. **Routes**: `#/start` (pick a level), `#/start/<level>/<slug>` (a reaction on the path), `#/start/<level>/done`.
5. **Pages**: `StartHerePage.svelte` (levels), `StartHerePlay.svelte` (the step screen with a breadcrumb and Next, as
   `DeckPlay.svelte`), `StartHereEnd.svelte`; the Home hero for a device with no finished run; the quiet links on
   Learn and Practice.
6. **Browser kind** (item 19), `learnerSite/model/browserKind.ts`: from a user agent and `navigator.standalone`, which
   app browser (or none), whether iOS Safari, whether Firefox. Pure, with a table of real user agents as the test cases.
7. **Device check (owner and assistant)**: open a link from Reddit, Instagram, Discord, WhatsApp, Messenger and
   TikTok on an iPhone and an Android phone; note the user agent (a debug page in development builds shows it) and
   whether storage is shared with the usual browser. Write the app list from that.
8. **Notices**: the app-browser bar, the progress line, the Home Screen suggestion (after the §5 check),
   `navigator.storage.persist()` after the first finished run. The About note.
9. `docs/code-layout.md` and `.dependency-cruiser.cjs` for the new folders; tick items 1 and 19 in the pipeline.

About 4–5 working sessions in all (Start here 3, keeping progress 1–2); complexity 1 each still holds.

## 7. How to tell whether it worked

No change to the weekly ping (it keeps its four fields). Compare **cohort week 1** for the cohorts that start after
launch with weeks 48 and 49 (before it), on the Weekly return page; a cohort needs 20+ devices to quote. Expect two
effects that point the same way: more first visits that end well (Start here), and fewer returning learners
miscounted as new (keeping progress), which both raise week 1. Watching three or four students take a first visit
tells more than the numbers while cohorts are small.

An option, not recommended now: a fifth ping field, "finished Start here before the first week ended", would split
cohort week 1 by whether Start here was finished. It changes the agreed ping and its privacy note.

## 8. Questions for the owner

Start here (item 1):

1. **Levels**: three (Starting out, Second year, Final year or beyond) plus "Not sure"? Recommended: yes.
2. **The paths** (§1 table): four reactions per level, the first one step at ●○○. Keep, or change any reaction?
3. **Rules**: practice rules (unlimited attempts, free hints), recommended; or daily rules (3 attempts, points)?
4. **Where it is offered** (§3): Home's main button for a device with no finished run, plus quiet links on Learn and
   Practice; not on arrival through a shared link. Recommended: yes.
5. **The end page** (§2): tiles, mastered, the Review line with its day, one next step (the level's starter deck, then
   its track, then the daily). Recommended: yes.
6. **Nothing stored**: the address carries the path; Home does not show "Continue Start here". Recommended: yes. (The
   alternative stores the chosen level in progress, a schema change, to show "Start here · 2 of 4" on Home.)
7. **Measuring**: no ping change (§7). Recommended: yes.

Keeping progress (item 19):

8. **The app-browser bar** from the first page, dismissible, back once on the first finished view; with Copy link and,
   on Android, Open in Chrome. Recommended: yes.
9. **The line for everyone** ("saved in this browser on this device · bookmark") on the first finished view and the
   end of Start here. Recommended: yes.
10. **The Home Screen suggestion**: early (end of Start here, first finished view) and beside export and import later;
    built with the manifest part of item 15, or after the device check (§5). Recommended: decide after the check.
11. **The device check** (§6 step 7): which phones can you test on (iPhone, Android, both), and which apps did your
    learners come from (Reddit was the first post)?
