# Custom decks with share links (pipeline item 2): plan

> **Status: agreed and built 2026-11-30** (the owner's answers to §9 are below; SPEC §1 and §5, "Decks"). Where this page and
> the spec differ, the spec wins. Human copy: `docs/custom-decks.html`. Prototype: branch
> `prototype/custom-decks` (throwaway, never merged; §2).

## 1. What it adds

A **deck** is the learner's own named list of reactions ("CHEM2001 week 5: enolates"), kept on their device. Practice
gets a second view, **My decks**, beside the library. A deck page shows "7 of 12 mastered", a **Practise next**
button and the reactions in the deck's order, like a problem set. While a reaction from a deck is played, the step
screen offers **Back to deck** and, on the finished view, **Next in deck**. **Share** copies a link that holds the
deck's name and reactions, so sending a deck needs no server and no account. A lecturer can post one link for a
class.

Decks reuse what exists: mastery per slug, the practice filters and search, practice runs (mode `practice`, no new
mode), the Share button and its `?via=share` mark, the problem-set page's look and Learn's "Next in set".

## 2. The prototype (done 2026-11-30)

Throwaway, on branch `prototype/custom-decks` (in the learner site, `src/learner/learnerSite/pages/practiceDecksPrototype/`,
shown in development builds only). Run `make dev`, open `http://localhost:5173/?variant=A#/practice`, and flip
variants with the black bar at the bottom or the ← → keys. Decks live in memory (a reload starts again from three
sample decks); "fake mastery" makes up progress for untried reactions; "open a shared link" opens a deck link with
one reaction that no longer exists. The 251 published reactions are used.

| Variant | Shape | Adding reactions |
|---|---|---|
| **A. Two views** | "All reactions \| My decks" tabs at the top of Practice. A deck opens as its own page (scheme cards in order, like a problem set). | A "＋ Deck" menu on every card (tick decks, make a new one). From a deck, "＋ Add reactions" opens the library in an **adding mode** ("Adding to X", ＋ Add / ✓ Added on each card, "Add all N shown", Done). |
| **B. Decks as a filter** | No new view: a row of deck chips above the filters; choosing one narrows the same list and shows a strip with progress, Practise next, Share. | **Select** turns on a tick on every card and a tray at the bottom: "N selected · Select all shown · Add to deck ▾ / New deck… · Add". |
| **C. Side panel** | Two panes: the library, and a sticky deck panel on the right (above the list on a phone). An open deck is a compact text list with ↑ ↓ ×. | With a deck open, every card has ＋ Add / ✓ In deck; "Add all N shown". |

All three share the **shared-link page** ("Shared with you", Save to my decks, Practise next without saving, "1 no
longer on the site") and the **deck strip** on the step screen (Deck · 2 of 12 · Back to deck · Next in deck).

### What the prototype showed

Clicked through every flow in headless Chromium at desktop and phone widths, with no console errors. Findings:

- **Building a deck of 12 needs a mode, not a menu.** A per-card menu is right for "add this one" but slow for a
  course week. A's adding mode and C's open panel both make it one tap per reaction; B's Select tray works but adds
  a dropdown and a separate Add step.
- **A search becomes a deck in four taps** (search "aldol", Select all shown, New deck…, Add in B; Add all shown in
  A and C). Worth keeping whichever variant wins.
- **The deck page needs the schemes.** C's compact text list is quick to edit but the reactions are hard to
  recognise by name alone; A's page (the problem-set look) reads best and is already familiar from Learn.
- **On a phone C fails**: the panel sits above 251 cards, and an open deck pushes the library off the screen.
- **B loses the deck's order** (the list follows the library's order) and mixes two ideas in one row of chips:
  filtering the library and choosing a deck.
- **Without Next in deck the learner falls out of the deck** after one reaction; the strip proved essential. In the
  real build it belongs on the finished view, as Learn's Next in set does.
- **A shared deck must explain itself** ("Shared with you … your progress counts either way") and show missing
  reactions rather than drop them silently.
- **Delete needs a confirmation that says progress stays** (mastery is per reaction, not per deck).

**Recommendation: variant A**, with "Add all N shown" in its adding mode (already in the prototype). It keeps
Practice's library unchanged for those who never make a deck, gives decks a page that looks like a problem set, and
works on a phone.

## 3. Flows (variant A)

- **Make a deck:** My decks → New deck (name) → the library opens in adding mode → ＋ Add on reactions, or filter or
  search and "Add all N shown" → Done → the deck page. Or "＋ Deck" on any library card → tick a deck or name a new
  one.
- **From elsewhere** (second step of the build): "＋ Deck" on the finished view of any run; "Save as deck" on a problem
  set (copies its reactions in order).
- **Practise:** My decks → a deck card's **Practise next: <title>** (the first reaction in deck order not yet
  mastered; "Start" before any is practised), or any reaction on the deck page. The step screen has a breadcrumb
  ("‹ CHEM2001 week 5") and the finished view **Next in deck: <title>** (the next not-mastered reaction after this
  one, wrapping) or **Deck mastered ✓**. Runs are ordinary practice runs and count everywhere (mastery, Review).
- **Edit:** on the deck page: Rename, ↑ ↓ to reorder, Remove from deck, ＋ Add reactions, Delete deck ("Your progress
  on its reactions stays").
- **Share:** the Share button on the deck page copies the deck's link (§4), "Link copied".
- **Receive:** the link opens the deck page with "Shared with you" and Save to my decks; Practise next works without
  saving (§9 Q2). A reaction no longer in the catalogue shows as "no longer on the site" and is skipped.

## 4. The deck link

```
https://arrowpushing.com/?via=share#/practice/deck?name=CHEM2001+week+5&r=aldol-addition,claisen-condensation,…
```

- **Slugs, not versions:** a deck plays each reaction's latest version, as Learn does; mastery is per slug, so a new
  version does not reset a deck's progress.
- **Readable on purpose:** a lecturer can see what a link holds, and slugs are stable where catalogue positions are
  not (a compact index encoding would break when reactions are added). 12 reactions make a link of about 350
  characters; a **cap of 60 reactions** keeps it under about 2,000, which every chat and browser accepts.
- **The name** is at most 80 characters; the deck's order is the order in `r`.
- **No server:** nothing is stored anywhere but the opener's device. The `?via=share` mark is the existing one, so
  the shared-link counter (pipeline item 4) already counts arrivals through deck links; no change to the ping.
- **Unknown or malformed parts** are ignored: an unknown slug is listed as missing, a malformed slug is dropped, a
  link with no valid reaction shows "This deck link is empty or broken".

## 5. Storage

A new optional progress field, `decks` (`schema/progress.schema.json`), in export and import:

```jsonc
"decks": [
  { "deckId": "k3f9q2", "name": "CHEM2001 week 5: enolates",
    "reactionSlugs": ["aldol-addition", "claisen-condensation"],
    "createdAt": "2026-11-30T10:12:00Z", "updatedAt": "2026-11-30T10:20:00Z" }
]
```

- `deckId`: random, 6–10 lowercase letters and digits, only for the device's routes (never in a link).
- **Import** merges by `deckId`; when both sides have a deck, the one with the later `updatedAt` wins. A deck saved
  from a link is a normal deck (no link back to its source), so its owner can edit it freely.
- Opening a link already saved (same name and same reactions) opens the saved deck instead of offering a copy.
- Mastery, done counts and next-in-deck are **worked out from the runs**, never stored, as Review's schedule is.

## 6. Routes

| Hash | Page |
|---|---|
| `#/practice` | the library (unchanged; the view switch shows "All reactions") |
| `#/practice/decks` | My decks |
| `#/practice/deck/<deckId>` | a deck |
| `#/practice/deck/<deckId>?add` | the library in adding mode for that deck |
| `#/practice/deck/<deckId>/<slug>` | a reaction played from the deck (its latest version): breadcrumb and Next in deck |
| `#/practice/deck?name=…&r=…` | a shared deck |

## 7. Terms (to add to `schema-design.md` §0)

| Term | Meaning |
|---|---|
| **deck** | A learner's own named, ordered list of reaction slugs, kept in progress. Not a problem set (authored, in a track, teaching one concept) and not a Review stack (a narrowing of the review queue). |
| **deck link** | A link holding a deck's name and slugs (§4). |
| **next in deck** | The first reaction after the current one, in deck order and wrapping, that is not mastered. |

## 8. Build order (strict TDD, as every build item)

1. Terms (§7) in `schema-design.md` §0; `decks` in `schema/progress.schema.json`; SPEC §1 and §5 updated from the
   owner's answers.
2. `src/learner/customDecks/` (new folder; `dependency-cruiser` and `docs/code-layout.md`): deck progress and next in
   deck; making, renaming, reordering, adding, removing (pure functions over progress); the deck link (write and read,
   with the malformed cases as fixtures); merging on import.
3. Routes (`siteRoutes.ts`) and the Practice view switch; My decks page; the deck page (from the problem-set page's
   parts); the "＋ Deck" menu; adding mode with "Add all N shown".
4. Playing from a deck: a play context like `learnPlayContext.ts` (breadcrumb, Next in deck, Deck mastered).
5. The shared-deck page and Save to my decks.
6. Other entry points: "＋ Deck" on the finished view; "Save as deck" on a problem set.
7. Tick item 2 in `docs/pipeline.md` and `docs/pipeline.html`.

About 4–6 working sessions; the complexity score of 2 holds.

## 9. Questions for the owner

1. **Which variant?** Recommended: **A** (two views), with "Add all N shown" in adding mode.
2. **A shared deck: saved when?** (a) only by Save to my decks; (b) **recommended:** saved automatically the first
   time the learner starts a reaction from it, the banner then saying "Saved to your decks · Remove". A link in a
   chat is hard to find again; a deck someone only looked at doesn't clutter My decks.
3. **Order:** **recommended:** the deck's own order, Practise next = first not mastered (as above). Alternative: a
   shuffled order each time.
4. **What the progress line counts:** **recommended:** "7 of 12 mastered · 9 practised" (the pipeline's wording plus
   practised, as problem sets show done and mastery).
5. **Cap:** 60 reactions a deck (link length). Enough?
6. **Home:** a small "Continue your deck" card for the deck played last, like Continue learning? Recommended: yes,
   in step 6.
7. **Later, not now:** Review narrowed to a deck (an "Only review" chip per deck); course and textbook decks (item 5)
   reuse the deck page and the link format as ready-made decks.

### The owner's answers (2026-11-30)

1. **Variant A**, with **a default set of decks** (starter decks) so it is clear what decks do: hand-written in
   `content/starterDecks.json`, built into the catalogue, listed under "Starter decks" on My decks.
2. **Yes:** a shared (or starter) deck is saved by itself the first time a reaction is started from it.
3. **The deck keeps its own order.**
4. **Yes:** "7 of 12 mastered · 9 practised".
5. **Yes:** at most 60 reactions.
6. **No Home card:** Home is already busy.
7. Not answered; stays "later".
