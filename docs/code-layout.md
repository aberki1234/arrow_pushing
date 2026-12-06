# ArrowPush code layout

> How the TypeScript under `src/` is arranged (agreed 2026-11-27). Human copy: `docs/code-layout.html`. Keep the two
> in step. `.dependency-cruiser.cjs` enforces every order on this page (`make lint`).

## The one rule

`src/` has three levels: **tiers**, **folders** and, in large folders, **subfolders**. At every level the parts run
in one line, lowest first, and a part may import only the parts before it (and anything in earlier tiers). Files in
the same subfolder, or in a folder without subfolders, may import each other freely. Import cycles are never allowed.

- A folder with 10 or more source files gets subfolders. A folder with subfolders keeps no files of its own: every
  file, including the folder's main file, sits in one of its subfolders.
- Subfolders are split by **role** first (pure, then glue, then components) and by domain concept second.
- Folder names carry no numbers; the order lives in `.dependency-cruiser.cjs`.
- Tests sit beside the code they test. Inside a folder a test may import later subfolders to set up its
  scenario (shipped code may not); tests still keep the tier and folder order. `src/testSupport/` sits outside the tiers and only tests may import it.

## Tiers

| Tier | Folders, lowest first | What it holds |
| --- | --- | --- |
| **core** | jsonValues, arrowNotation, stateGraphs, reactionFiles, attemptAssessment, stereoQuestions, trackFiles, mistakeFamilyFiles, starterDeckFiles, startHereFiles, masterChallengeFiles, catalogue, weeklyReturn, learnerReports | The domain model and the reaction, track and mistake-families file formats. Pure, shared by everything. |
| **drawing** | moleculeDrawing | Turning states into SVG drawings. Pure. |
| **learner** | stepSession, weeklyReturnPing, learnerProgress, dailyPuzzle, learnerStatistics, spacedReview, learnTracks, customDecks, startHere, masterWeeks, siteData, learnerReportSending, learnerSite | Everything the learner site needs, from a step session to the Svelte app. Never reaches RDKit.js or Node. |
| **tooling** | chemistryToolkit, reactionLinting, catalogueBuilding, draftSync, buildTools | RDKit.js and the Node tools that check, build and push content. |
| **create** | reactionEditing, reactionEditor, editorFileServer | The authoring decisions and the Create app. |
| **server** | reactionDatabase, weeklyReturnCounters, learnerReportStore, backendServer | Postgres and the HTTP server. |

Tooling sits above learner on purpose: the tier order alone keeps RDKit.js, the linter, Create and the server out of
the learner site (the `learner-site-never-loads-node-tools` rule says the same, as a second check).

## Subfolder roles

### In the two apps (`learnerSite/`, `reactionEditor/`)

Lowest first: **model → components → io → workspaces → pages → app**.

| Role | What it holds |
| --- | --- |
| **model** | Pure TypeScript: decisions, view text, routes, and the interfaces that `io` adapters satisfy. No DOM, no fetch, no storage. |
| **components** | Svelte components that render what they are given and report what the user did through callbacks. May use `model`. Do no I/O and own no task. |
| **io** | Modules that talk to the outside world (fetch, storage, cookies, the lint worker, focus): the adapters, and for now files that mix pure logic with I/O. |
| **workspaces** | Svelte components that each own one task (a run through a reaction, a stage of a draft). They combine components and may use `io`. |
| **pages** | What the app routes to. A page loads what it needs and hosts workspaces and components. |
| **app** | The root component, routing, the entry point, `index.html` and the site CSS. |

`components` sits below `io`, so the import rule itself stops a component doing I/O.

### Shared by other folders

| Role | What it holds |
| --- | --- |
| **model** | The pure types, errors and rules of a folder that is mostly I/O (e.g. `reactionDatabase/model/`). |
| **shell** | Command-line parsing and the `runFromShell.ts` entry. |

Every other subfolder is named after its domain concept (`rules/`, `scheme/`, `mechanism/`, …).

## Folders with subfolders

| Folder | Subfolders, lowest first | Status |
| --- | --- | --- |
| create/reactionEditing | draft → mechanism → outline → teaching → publishing → review | done |
| create/reactionEditor | model → components → io → workspaces → pages → app | done |
| learner/learnerSite | model → components → io → workspaces → pages → app | done |
| tooling/reactionLinting | findings → rules → tracks → mistakeFamilies → masterChallenges → shell | done |
| drawing/moleculeDrawing | shared → state → scheme | done |
| server/reactionDatabase | model → connection → users → reactions → transfer | done |
| server/backendServer | requests → settings → routes → shell | done |
| tooling/catalogueBuilding | naming → assembly → output → shell | done |

What each subfolder holds:

- **reactionEditing** — `draft/` reading and editing the draft document (reactionDraft, startState, reactionSlugs,
  lintPlaces, fieldEdits) and the Start stage's molecule list and search (commonMolecules, moleculeSearch); `mechanism/` drawing arrows into steps, atoms, regeneration, Show H, deletion, undo,
  structure exchange with Ketcher; `outline/` the mechanism outline and state strip; `teaching/` drawn wrong answers
  and the Teaching checklist; `publishing/` Publish tasks, the progress line, suggestions, Play as learner;
  `review/` the reviewer's diff.
- **reactionEditor** — `model/` editorSession, editorView, createView, fieldText, draftCreation, reviewView,
  ketcherApi and the store interfaces; `components/` include KetcherFrame (Ketcher in a frame, used by
  StructureEditorDialog) and MoleculeSearchBox; `io/` the file-store and server adapters, contributorClient,
  batchPublishing, draftDeleting, the lint worker, fieldFocus, moleculeNameLookup (PubChem); `workspaces/` the four
  stages, StartingMaterialsList, TeachingItemPane, CreateWorkspace, ReviewerNotes, SignInCard; `pages/`
  CreateHome, ReviewQueue, ReviewScreen, UsersPage, AccountPage (Your account); `app/` EditorApp and the entry.
- **learnerSite** — `model/` view models and routes; `components/` the tiles, cards, scheme, MoleculeCanvas,
  ArrowControls, StepActionBar, RunSummary; `io/` storage, loading, theme cookie; `workspaces/` StepPlay, StepScreen,
  CheckpointRun; `pages/` the routed pages; `app/` App, SiteHeader, the entry and `icons/` (favicon, apple-touch icon; Create keeps a copy in its own `app/icons/`).
- **reactionLinting** — `findings/` the finding type and the linter's reading of a reaction; `rules/` the rule
  files and `reactionLint.ts`; `tracks/` track lint; `mistakeFamilies/` the mistake-families file lint; `masterChallenges/` the Master challenge and queue files'
  lint; `shell/` the command line.
- **moleculeDrawing** — `shared/` geometry, layout, labels and abbreviated groups; `state/` a state's drawing and
  curved arrows; `scheme/` the catalogue card scheme.
- **reactionDatabase** — `model/` table types, errors, permissions; `connection/` Postgres and migrations;
  `users/` site users and access tokens; `reactions/` versions, drafts, publishing, submissions; `transfer/`
  export and import.
- **backendServer** — `requests/` pure request and refusal answers; `settings/` settings, dependencies, the owner
  account; `routes/` authentication and the HTTP routes; `shell/` the command line.
- **catalogueBuilding** — `naming/` content-hashed names, errors, the daily calendar; `assembly/` reading published
  versions and tracks, assembling the catalogue; `output/` writing the site and the backup; `shell/` the command
  lines.

## Placement notes

- **The weekly return ping** (docs/SPEC.md §5) has one folder per tier, each holding nothing else:
  `core/weeklyReturn/` (UTC ISO weeks, the ping and the server's check on it, the owner page's tables),
  `learner/weeklyReturnPing/` (the device's attempted weeks, spotting a check, sending the ping; below
  `learnerProgress/`, which stores the weeks and merges them on import), `server/weeklyReturnCounters/`
  (the counters, the per-address rate limit, receiving a ping). The thin connecting pieces stay where their
  kind lives: migration `0005_weekly_return_counters.sql` and its table types in `reactionDatabase/`,
  `backendServer/routes/weeklyReturnRoutes.ts`, the hook in `learnerSite/model/learnerRun.ts`, the toggle on
  `ProgressPage.svelte`, the privacy note on `AboutPage.svelte`, and `reactionEditor/pages/WeeklyReturnPage.svelte`.

- **The feedback form** (docs/SPEC.md §5, "Feedback form") has one folder per tier, as the ping:
  `core/learnerReports/` (checking a learner report, its GitHub issue's text), `learner/learnerReportSending/`
  (the request from the form, sending it, the attached line, screenshot sizes) and
  `server/learnerReportStore/` (the rows, opening the issue, receiving a report with the rate limit and daily
  cap; it reuses `weeklyReturnCounters/addressRateLimit.ts`). The thin pieces: migration
  `0008_learner_reports.sql` and its table type, `backendServer/routes/learnerReportRoutes.ts`,
  `learnerSite/workspaces/FeedbackForm.svelte`, `learnerSite/io/feedbackFormOpening.ts` and
  `screenshotShrinking.ts`, the button in `SiteHeader.svelte` and the link in `StepPlay.svelte`, the privacy
  note on About, and Create's `reactionEditor/pages/LearnerReportsPage.svelte`.

- **Decks** (SPEC §5, "Decks"): the `Deck` type and its merge on import sit in `learner/learnerProgress/` (which
  stores them); making and changing decks, their progress and deck links in `learner/customDecks/`; the starter
  decks file in `core/starterDeckFiles/`, checked and copied by `catalogueBuilding/assembly/starterDeckCompiling.ts`;
  the pages in `learnerSite/` (the library itself moved to `workspaces/PracticeLibrary.svelte`).

- **Start here** (SPEC §5, "Start here"): the content file's schema and types in `core/startHereFiles/`, checked
  against the reactions, starter decks and tracks and copied by `catalogueBuilding/assembly/startHereCompiling.ts`;
  the tutorial's guidance (expected taps, refusals, rings, the coach's text) in `learner/startHere/`; the
  `startHereShown` flag in `learner/learnerProgress/`; the pages `learnerSite/pages/StartTutorialPage.svelte` and
  `StartLevelPage.svelte`; the coach on `workspaces/StepPlay.svelte`.

- **Keeping progress** (SPEC §5, "Keeping progress"): the browser's kind in `learnerSite/model/browserKind.ts`, the
  notices' words and the bar's rules in `model/keepingProgressView.ts`, the bar in `components/AppBrowserBar.svelte`,
  the progress line on `components/RunSummary.svelte` (the first finished run, from `runSummaryView.ts`), and
  `navigator.storage.persist()` in `io/storageKeeping.ts`, called by `model/learnerRun.ts` after the first run.

- `coordinateSeeding.ts` (laying out a state's 2D coordinates with RDKit.js) lives in `tooling/chemistryToolkit/`:
  both the linter's `seed-coordinates` command and `reactionEditing` use it, so it must sit below both.
- `stateAtomConsistency.ts` lives in `tooling/reactionLinting/` (its only user), so `core/` never needs RDKit.js.
- `lintRequests.ts` (the lint worker's request protocol) lives with the worker in `reactionEditor/`.

## Follow-ups (not done yet)

- Merge `trackFiles` into `reactionFiles`, and `siteData` into `learnerSite`; move `staticFileNaming` out of
  `catalogueBuilding`.
- A rule that code outside a folder imports only that folder's entry file.
- Split the files that mix pure logic with I/O (`io/` holds them for now).
