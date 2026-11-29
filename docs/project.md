# Project: Geography Browser Game

**Description:** Creating an in browser geography game to learn about countries, flags, languages, capital cities and more.

## Project instructions
Keep it concise. Friendly tone. Vanilla JS and CSS, no external dependencies. Keep changes atomic unless asked otherwise. Must run in the browser as a static site.

## Working preferences (stated by the user)
- Don't test in Firefox and don't flag it as a gap (cross-browser pass is an end-of-project item).
- For browser testing, use the dev server at `localhost:8080` (`node tools/serve.mjs 8080`).
- From M10 on, verify with specs shipped alongside each feature (`e2e/`, `npm run e2e`). Use the built-in browser only for a quick look at new visuals or to debug failing specs, not a full manual walk.
- Commits: one brief step per commit, with that step's specs and unit tests.
- **The `.md` files in this `docs/` folder are the source of truth** for the design docs (since 2026-11-29). Read and update them here; don't copy them to or sync them with the claude.ai Project's docs.

## Environment notes
- Repo: `/Users/aled/workspace/geogame` (static site, vanilla ES modules; the only npm dependency is dev-only `@playwright/test`).
- Unit tests: `node --test`. Browser specs: `npm run e2e` (run on the Mac; Chromium can't be downloaded in the cloud sandbox).
- The cloud sandbox can't reach `localhost:8080` except through the built-in browser.

## Contents of this docs folder
See `README.md`.
