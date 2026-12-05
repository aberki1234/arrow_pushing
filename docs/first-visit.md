# Guided first session and keeping progress (pipeline items 1 and 19): plan

> **Status: agreed 2026-12-05 after the mockup, then simplified the same day** (see "Revised" below); written into
> SPEC §5 ("Start here", "Keeping progress"). Building. Both items are agreed in outline (SPEC §5, "Guided first session" and "Keeping
> progress"); the owner's answers are in §8 and the sections below are written to them. Human copy:
> `docs/first-visit.html`. Where this page and the spec differ, the spec wins.

Both items serve one milestone (pipeline M1, "Keep the learners who arrive"): a first visit that ends with a sense of
progress, and progress that is still there when the learner comes back. Measured by cohort week 1 (see §7).

## Revised 2026-12-05, after the mockup (the spec wins over §1–§3 below)

The owner simplified Start here after trying the mockup; SPEC §5 "Start here" has the result:

- **No level reactions.** Start here only shows how to tap and then points to a deck: tutorial → level → My decks
  with the suggested starter deck marked (and a line to the level's track in Learn). No end page.
- **The tutorial opens by itself** on a device with no finished run that has not seen it, landing on Home (not on a
  link to another page, such as `#/daily` or a deck link; owner, 2026-12-05), not on arrival through a
  shared link. Progress stores one flag, `startHereShown`, so it opens by itself only once (this replaces "nothing
  stored").
- **Large Skip buttons**: "Skip tutorial" at the bottom of the tutorial and "Skip to the main site" on the level
  choice both go straight to Home.
- **Afterwards** Home is as before, with a quiet "New here? How to tap" link (also on Learn and Practice).
- `content/startHere.json` holds the tutorial reaction and, per level, only the suggested starter deck and track.

## 1. Start here: what it adds (item 1)

A first-time visitor today lands on Home: a hero with "Today's puzzle" and "Practice mode", then the daily card, Learn,
Practice and Progress, with 251 reactions and 29 tracks behind them. **Start here** gives them a short path with an
end instead:

1. **The tutorial** (owner, 2026-12-05), **only for a learner who has not finished any reaction yet** (owner,
   2026-12-05: a learner who opens Start here later, from a quiet link, goes straight to the level choice and plays
   three reactions, "Start here · 1 of 3"). The same for every level: `hydroxide-and-hydronium` (one step, two arrows: one
   from a lone pair, one from a bond), played on the real step screen with guidance on top. A "Skip tutorial" link
   is always there.
   - **Arrow 1, guided:** a pulsing highlight and a line of text show each tap ("Tap a lone pair on O⁻", then "Now
     tap the H it attacks"); any of the O⁻ lone pairs will do. A wrong tap gets "Not that one: tap the glowing pair"
     and nothing else happens.
   - **Arrow 2, on your own:** the text says what to do ("The O–H bond's electrons go to O: tap the bond, then the
     O"); a highlight comes only after a wrong tap or about 8 seconds with no tap.
   - **Check** is then highlighted, with one line on what it does, and one line: "Stuck? Hint shows you, free in
     practice."
   - It is an ordinary practice run (mode `practice`): it shows ✓, counts as mastered, and its first check counts the
     device for the week as any run does.
   - Not taught here: the ① ② badges and the fish-hook control. They get a one-time tip the first time each appears
     in a reaction (a small later item, not part of this build).
2. **Pick a level**: "Where are you with organic chemistry?" with three answers and "Not sure":
   - **Starting out** (first year) → Foundations;
   - **Second year** → Core;
   - **Final year or beyond** → Advanced and Graduate;
   - **Not sure** → Starting out.
   The levels are the curriculum's (`CurriculumLevel`: foundations, core, advanced; graduate is folded into advanced).
3. **Play three short reactions** chosen for that level, one after another, with the practice rules (unlimited
   attempts, free hints). The step screen shows a breadcrumb ("Start here · 2 of 4", the tutorial counting as 1) and
   the finished view has **Next** (as "Next in deck" does), and "Skip this one".
4. **The end**: a page that shows what the learner did and gives one next step (§2).

Start here reuses what exists: practice runs (no new run mode, counted everywhere: mastery, Review, the weekly
ping), the step screen, the deck breadcrumb and "Next in deck" on the finished view, starter decks and tracks as the
place to go next.

### The paths (agreed 2026-12-05)

From the opening problem sets of each level's tracks, 1–2 steps each, mixed types. The tutorial took
`hydroxide-and-hydronium` out of Starting out; Second year dropped `radical-bromination-methane` (fish-hooks, not
taught by the tutorial) and Final year the Wittig reaction (the only ●●●).

| Level | Reactions after the tutorial (track, tier, steps) | Ends on |
|---|---|---|
| Starting out | `sn2-hydroxide-bromomethane` (F2, ●○○, 1) · `e2-2-bromopropane-ethoxide` (F3, ●○○, 1) · `propene-and-hbr` (F4, ●○○, 2) | starter deck "Substitution or elimination?"; track F1 Curved arrows |
| Second year | `butadiene-and-ethene-diels-alder` (C8, ●○○, 1) · `base-catalysed-enolisation-of-acetone` (C1, ●●○, 2) · `methoxide-and-2-4-dinitrochlorobenzene` (C4, ●●○, 2) | starter deck "Enolates in one week"; track C1 Enols and enolates |
| Final year or beyond | `simmons-smith-cyclopropanation` (A4, ●●○, 1) · `alder-ene-reaction` (A8, ●●○, 1) · `tiffeneau-demjanov-ring-expansion` (C6, ●●○, 2) | starter deck "Named reactions for finals"; track G1 Robinson's tropinone |

## 2. The end of Start here

One page, `#/start/<level>/done`, reached from the last reaction's finished view:

- **What you did**: each reaction's title with its tiles (✓ ~ ✕), and a line: "11 arrows drawn, 8 first try".
- **What you've got**: reactions now mastered ("2 mastered"); if a mistake was made, the Review line it created:
  "1 past mistake will come back to you on Tuesday in Review" (the Review schedule already makes this item; the page
  only names it). This is the first reason to return, so it is said plainly.
- **One next step**, the level's starter deck as the main button ("See your suggested deck"), the level's track as a
  second link, and "A new daily puzzle every day" with the time to the next one. **Neither starts the deck or the track
  (owner, 2026-12-05):** the button opens **My decks** with the suggested starter deck outlined, labelled "Suggested
  for you" and scrolled into view, beside the other starter decks; the link opens **Learn** with the suggested track
  marked the same way among the tracks of its level. The learner chooses. The mark comes from the address only
  (`#/practice/decks?suggested=<starterDeckSlug>`, `#/learn?suggested=<trackSlug>`): nothing is stored, and it is gone
  on the next visit.
- **Keeping your progress** (item 19, §4): "Your progress is saved in this browser on this device" with the suggestions
  that apply to the learner's browser.

## 3. Where Start here is offered

- **Home, for a device with no finished run**: the hero's main button becomes **Start here** ("4 short reactions · about
  5 minutes"), and "Today's puzzle" becomes the second button. Once any run is finished, Home is as today.
- **Always, quietly**: a "New here? Start here" link on Learn's track list and at the foot of Practice, so a learner
  who skipped it, or a lecturer showing the site, can find it.
- **Not** on arrival through a shared link: someone sent a reaction, a deck or the daily plays that. Their finished
  view may offer "New here? Start here" as a quiet link.

Start here is not remembered: the address carries the step (`#/start/tutorial`, `#/start/<level>/<slug>`), so nothing
new is stored in progress. A learner who leaves halfway finds the usual Home on their next visit, with Continue
practising on it.

## 4. Keeping progress: what it adds (item 19)

Progress lives only in `localStorage`. Two common cases lose it:

- **An app's own browser.** A link tapped in Facebook, Messenger, Instagram, TikTok, Snapchat, LinkedIn, Line and
  similar often opens inside the app, with storage apart from the learner's usual browser. Progress made there is not
  in Chrome or Safari when the learner comes back, and the weekly ping counts them as a new device. These apps add a
  documented mark to the browser's user agent (`FBAN`/`FBAV`, `Instagram`, and so on), so they can be recognised. Some
  app browsers cannot: an app that opens links in Safari's built-in viewer on iOS looks exactly like Safari, and its
  storage is still the app's own. **Reddit** (the only source of learners so far) is checked by the owner on Android
  (§5); on Android an app that opens links in a Chrome custom tab shares Chrome's storage and needs no notice.
- **Safari on iPhone and iPad** deletes all of a site's script-written storage (`localStorage` included) after 7 days
  of Safari use without visiting the site. Web apps on the Home Screen are exempt, but whether a Home Screen copy starts
  with empty storage cannot be checked without an iPhone (see "Moved to item 15" below).

The site does three things, none sending anything anywhere (the user agent is read on the device only):

1. **A notice in a recognised app browser** (Facebook, Messenger, Instagram, TikTok, Snapchat, LinkedIn, Line; Reddit
   only if the §5 test shows it is recognisable and keeps separate storage): a slim bar, not a dialog, from the first
   page: "You're in Instagram's browser. Progress saved here stays here: open ArrowPush in your own browser to keep
   it." with **Copy link** and, on Android, **Open in Chrome** (an `intent://` link, which most Android app browsers
   hand to Chrome). Dismissible; it comes back once, on the first finished view.
2. **Ask the browser to keep the storage**: `navigator.storage.persist()`, called once after the first finished run,
   in Chromium-based browsers only (Chrome, Edge, Samsung Internet and others: they grant or refuse silently). Not in
   Firefox, which asks the user, and not in Safari, which nobody can test.
3. **One line for everyone** on the first finished view and the end of Start here: "Your progress is saved in this
   browser on this device. Bookmark arrowpushing.com to come back to it." This covers the browsers that cannot be
   recognised, including iPhone ones.

The About page's privacy note gains a sentence: the site reads the browser's name on the device to show these
notices, and sends nothing.

**Moved to item 15 (owner, 2026-12-05):** the iPhone "Add to Home Screen" suggestion. A Home Screen web app on iOS
has had its own storage apart from Safari's, so adding the site could start the learner from zero; without a manifest
the icon may open in Safari and not be exempt from the 7-day rule at all. Neither can be checked without an iPhone. It
is built with item 15's manifest and a way to move progress across, once someone can test it on an iPhone.

## 5. The Reddit check (owner, Android; nothing to build)

1. In the Reddit app, tap a link to arrowpushing.com (the original post, or a link sent to oneself in Reddit chat).
2. Finish one reaction in the browser that opens.
3. In that same browser, open whatismybrowser.com and copy its "user agent" line.
4. Open arrowpushing.com in Chrome on the same phone: does the Progress page show that reaction?

If (4) shows it, Reddit on Android shares Chrome's storage (a custom tab) and needs no notice. If not, the user agent
from (3) says whether it can be recognised; if so, Reddit joins the notice's list. Result: *(waiting)*.

## 6. Build order (strict TDD, as every build item)

0. **Mockup first (owner, 2026-12-05):** `mockups/start-here/index.html`, a throwaway static page, published as a
   private artifact so the owner can try it on a phone: the Home hero, the tutorial with real tapping on a
   hand-drawn OH⁻ + H₃O⁺ and the guidance above, the level choice, the three reactions as stand-ins ("pretend you
   played it: ✓ / ~ / ✕"), the end page, and switches ("Pretend: in Instagram's browser") for the notices. What the
   owner finds goes into this page, then into SPEC §5 and `spec.html`.
1. The owner's answers into SPEC §5 and `spec.html`; terms in `docs/schema-design.md` §0 (**Start here path**: the
   tutorial and a level's short ordered list of reactions for a first visit; **app browser**: a browser inside another
   app, with its own storage).
2. **Content**: `content/startHere.json` (`schema/startHere.schema.json`: the tutorial reaction and its guidance, and
   per level a slug list, the starter deck and the track it ends on), hand-written; checked and copied into
   `catalogue.json` as `startHere` by the catalogue build (an unknown reaction, deck or track refuses the build), like
   starter decks. New folder `core/startHereFiles/` (schema and types) beside `starterDeckFiles/`.
3. **Logic**, new folder `learner/startHere/`: the path for a level, the next reaction (skipping one that left the
   catalogue), the tutorial's guidance state (which tap is expected, whether a tap is accepted in the guided arrow,
   when the highlight shows in the unguided one), the end page's summary from the stored runs (tiles, arrows and
   first tries, the mastered count, the Review item made and its day).
4. **Routes**: `?suggested=` on `#/practice/decks` and `#/learn` (outline, label, scroll into view); `#/start` and `#/start/tutorial`, `#/start/level` (pick a level), `#/start/<level>/<slug>`,
   `#/start/<level>/done`.
5. **Pages**: the tutorial (the step screen with a guidance layer: highlights on pick targets, a line of text,
   refusing other taps during the guided arrow), the level choice, the play page (as `DeckPlay.svelte`), the end page;
   the Home hero for a device with no finished run; the quiet links on Learn and Practice.
6. **Browser kind** (item 19), `learnerSite/model/browserKind.ts`: from a user agent, which app browser (or none),
   whether Android, whether Chromium, whether Firefox. Pure, with a table of real user agents as the test cases.
7. **Notices**: the app-browser bar, the line for everyone, `navigator.storage.persist()` after the first finished
   run in Chromium. The About note.
8. `docs/code-layout.md` and `.dependency-cruiser.cjs` for the new folders; tick items 1 and 19 in the pipeline.

About 5 working sessions in all (Start here with the tutorial 4, keeping progress 1); complexity 1 each still holds,
the tutorial's guidance layer being the largest piece.

## 7. How to tell whether it worked

No change to the weekly ping (it keeps its four fields). Compare **cohort week 1** for the cohorts that start after
launch with weeks 48 and 49 (before it), on the Weekly return page; a cohort needs 20+ devices to quote. Expect two
effects that point the same way: more first visits that end well (Start here), and fewer returning learners
miscounted as new (keeping progress), which both raise week 1. Watching three or four students take a first visit
tells more than the numbers while cohorts are small.

An option, not recommended now: a fifth ping field, "finished Start here before the first week ended", would split
cohort week 1 by whether Start here was finished. It changes the agreed ping and its privacy note.

## 8. The owner's answers (2026-12-05)

Answered in a grilling session; each recommendation below was accepted.

1. **Levels**: three (Starting out, Second year, Final year or beyond) plus "Not sure".
2. **The paths**: fine as drafted, and **a tutorial reaction first** that shows the tapping (§1), for everyone,
   before the level choice; each level then plays three reactions.
3. **The tutorial**: arrow 1 guided (wrong taps refused), arrow 2 on the learner's own with a late highlight, then
   Check; teaches only start tap, destination tap and Check (one line on Hint); an ordinary practice run; Skip tutorial.
4. **Rules**: practice rules.
5. **Where it is offered**: Home's main button for a device with no finished run, quiet links on Learn and Practice,
   not on arrival through a shared link.
6. **The end page** as in §2. **Nothing stored.** **No ping change.**
6b. **The end page points, it does not choose:** the deck button and the track link open My decks and Learn with
    the suggestion marked ("Suggested for you"), not the deck or track itself; the mark lives in the address only.
6a. **The tutorial only for a device with no finished run**; from a quiet link later, Start here begins at the level
    choice.
7. **A static HTML mockup first**, tried on a phone as a private artifact (in the Claude app or Chrome signed in to
   claude.ai), with switches for the notices; the spec is updated once, after it is tried.
8. **The app-browser bar** as in §4 (documented app marks; Reddit only on the evidence of §5), with Copy link and Open
   in Chrome; **the line for everyone**; `persist()` in Chromium only.
9. **The iPhone Home Screen suggestion** moves to item 15 (only Android to test on).
10. **Sources**: Reddit only so far; a YouTube channel may follow to go with the weekly challenge, so the arrival
    field (item 7) should allow a YouTube value.
