# Run inside the project environment: conda activate mech_training (see environment.yml),
# or: conda run -n mech_training make check
#
# The conda environment provides Node.js. A shell profile (nvm) may put another Node.js earlier on
# PATH, so the active conda environment's bin folder is put first.
ifdef CONDA_PREFIX
export PATH := $(CONDA_PREFIX)/bin:$(PATH)
endif

# The two Node command-line tools (TypeScript run by tsx): the reaction linter and the catalogue
# build (src/tooling/reactionLinting, src/tooling/catalogueBuilding).
REACTION_LINTING = npx tsx src/tooling/reactionLinting/shell/runFromShell.ts
CATALOGUE_BUILDING = npx tsx src/tooling/catalogueBuilding/shell/runFromShell.ts

# Tests run at the lowest priority and, where systemd's user manager runs (WSL with systemd, most
# Linux desktops), in a memory-capped scope without swap: past TEST_MEMORY the kernel kills the
# test run alone (exit 137) instead of freezing the machine. TEST_MEMORY=8G make test to raise it.
TEST_MEMORY ?= 5G
MEMORY_CAP := $(shell systemd-run --user --scope -q true >/dev/null 2>&1 && \
	echo systemd-run --user --scope -q -p MemoryMax=$(TEST_MEMORY) -p MemorySwapMax=0)
LOW_PRIORITY_CAPPED = $(MEMORY_CAP) nice -n 19

# The files Prettier formats: TypeScript/JavaScript, Svelte and the site's CSS (fixtures, docs and
# mockups keep their own layout).
PRETTIER_FILES = "**/*.ts" "**/*.js" "**/*.cjs" "**/*.svelte" "src/**/*.css"

.PHONY: lint
lint: lint-typescript lint-reactions lint-tracks lint-mistake-families lint-master

.PHONY: lint-typescript
lint-typescript:
	npx prettier --check $(PRETTIER_FILES)
	npx eslint .
	npx tsc --noEmit
	npx svelte-check --tsconfig tsconfig.json --fail-on-warnings --threshold warning
	npx depcruise src

# The reaction linter on the example reactions: they must stay clean.
.PHONY: lint-reactions
lint-reactions:
	$(REACTION_LINTING) lint fixtures/reactions/*.json

# The Learn track files (docs/schema-design.md §6.1): the example track against the example
# reactions, and the real tracks, if any, against the published backup in content/published/.
.PHONY: lint-tracks
lint-tracks:
	$(REACTION_LINTING) lint-tracks fixtures/tracks/*.json --published-folder fixtures/reactions
	$(if $(wildcard content/tracks/*.json),$(REACTION_LINTING) lint-tracks content/tracks/*.json \
		--published-folder content/published)

# The mistake families (docs/schema-design.md §6.2): the example file against the example reactions,
# and the real one against every misconception tag in the published backup. An unplaced tag is a
# warning, so a contributor's new tag does not block the build.
.PHONY: lint-mistake-families
lint-mistake-families:
	$(REACTION_LINTING) lint-mistake-families fixtures/mistake_families/mistakeFamilies.json \
		--published-folder fixtures/reactions
	$(REACTION_LINTING) lint-mistake-families content/mistakeFamilies.json \
		--published-folder content/published

# The Master files (docs/schema-design.md §6.3): the example challenges and queue against the example
# reactions, and the real ones, once content/masterQueue.json exists, against the published backup.
.PHONY: lint-master
lint-master:
	$(REACTION_LINTING) lint-master fixtures/master --queue fixtures/master_queue/masterQueue.json \
		--published-folder fixtures/reactions
	$(if $(wildcard content/masterQueue.json),$(REACTION_LINTING) lint-master content/master \
		--queue content/masterQueue.json --published-folder content/published)

# Empty build/site/ but keep the folder, so a running `make dev` keeps serving it.
EMPTY_SITE = mkdir -p build/site && find build/site -mindepth 1 -delete

# Build the learner site's catalogue from the example reactions, track and Master files into build/site/, a fresh calendar
# each time; the real build passes --previous-catalogue instead.
.PHONY: catalogue
catalogue:
	$(EMPTY_SITE)
	$(CATALOGUE_BUILDING) build fixtures/reactions/*.json --out build/site --start-new-calendar \
		--tracks-folder fixtures/tracks --mistake-families fixtures/mistake_families/mistakeFamilies.json \
		--starter-decks fixtures/starter_decks/starterDecks.json --start-here fixtures/start_here/startHere.json \
		--master-folder fixtures/master --master-queue fixtures/master_queue/masterQueue.json

# The same catalogue from the real content, as the deploy builds it (content/published, the tracks, the Master files
# in content/master/ and content/masterQueue.json), into build/site/ for `make dev`: to preview challenges and tracks
# before they are merged. Local only, with a fresh calendar; nothing is deployed.
.PHONY: catalogue-content
catalogue-content:
	$(EMPTY_SITE)
	$(CATALOGUE_BUILDING) build content/published/*/*.json --out build/site --start-new-calendar \
		--tracks-folder content/tracks --mistake-families content/mistakeFamilies.json \
		--starter-decks content/starterDecks.json --start-here content/startHere.json \
		--master-folder content/master --master-queue content/masterQueue.json

# The learner site (src/learner/learnerSite, Vite): the app built into build/app/, then merged with a
# fresh catalogue in build/site/ (open it with a static server, e.g. npx vite preview).
.PHONY: site
site: catalogue
	npx vite build
	cp -r build/app/. build/site/

# The development server, reading the catalogue from build/site/ (run make catalogue or make catalogue-content
# first).
.PHONY: dev
dev:
	npx vite

# The reaction editor (src/create/reactionEditor), served with its reaction-file server: drafts are read
# from and saved to content/reactions/. Development only; open http://localhost:5174/.
.PHONY: editor
editor: ketcher
	npx vite --config vite.editor.config.ts

# The editor built for the backend server, into build/editor/ (it saves to the server's database).
.PHONY: editor-build
editor-build: ketcher
	npx vite build --config vite.editor.config.ts

# Ketcher, Create's structure editor (item 10h): the pinned release, checksum-checked, into
# vendor/editor-public/ketcher (not in git; skipped when that version is already there).
.PHONY: ketcher
ketcher:
	npx tsx src/tooling/buildTools/runFromShell.ts fetch-ketcher

# The backend server (src/server/backendServer): sign-in, the reaction API and the built editor. Settings
# come from environment variables (src/server/backendServer/settings/serverSettings.ts); it applies migrations first.
.PHONY: server
server:
	npx tsx src/server/backendServer/shell/runFromShell.ts serve

.PHONY: test
test:
	$(LOW_PRIORITY_CAPPED) npx vitest run

# Rewrite the TypeScript/JavaScript files in Prettier's layout (lint only checks it).
.PHONY: format
format:
	npx prettier --write $(PRETTIER_FILES)

# What to run before reporting work done, and what the pre-push hook runs.
.PHONY: check
check: lint test
