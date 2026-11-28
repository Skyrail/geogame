# Milestone 13: as-built notes

Companion to `design/milestone-13.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M13 changes" in `design/first-steps.md`.

## Commits
1. `b4a112a` `js/transfer.js` (pure) and `normaliseSave`. 2. `832b4ea` Export UI, Stats button always shown. 3. `52f1612` Import UI. 4. `4dc09b5` Docs.

## Results
- `node --test`: **344** passing. `npm run e2e`: **111** specs passing (97 at M12, plus `data-export.spec.mjs`, `data-import.spec.mjs` and changes to `stats-panel.spec.mjs`). No `waitForTimeout`.

## Deviations and findings
- **Choice flow in the summary card.** The brief describes Replace / Merge and Replace saved game / Keep my saved game but not how they combine. Built as: when exactly one choice is needed, picking an option imports straight away (Merge, Keep my saved game, or a confirmed Replace); with no choice there is an **Import** button; when both a stats choice and a saved-game choice are needed, the options are toggles and **Import** stays disabled until both are made. Replace options need a second click within about 3 s (`Really replace?`; the delay is now `CONFIRM_MS` from `js/ui/confirm.js`, shared with Reset stats and the pause menu).
- **`normaliseSave`** is exported from `store.js` rather than living in a new module; `transfer.js` imports it (store.js touches no DOM or storage at import time). `loadGame` behaves as before.
- **All-or-nothing writes** are `store.applyImport`: it snapshots the three keys, writes stats, settings, then game, and puts every key back if any write throws.
- **A missing `settings.mode`** in an imported game is a Find game (as in M4 saves); an unknown one is dropped as `unknown mode "…"`.
- **Summary counts** say `games` for the history entries in the file (at most 20), not for every game ever played.
- **Element id `data-load`** (not `data-import`): `tests/no-runtime-deps.test.mjs` reads `import'` followed by a quote as an import statement.
- **Export reads storage**, via `readExportParts`, and downloads through `downloadText` in the new `js/ui/download.js`; remembered options are always present (defaults when never changed), so even an empty browser exports a file with settings.
- **Summary wording:** `describeImport(parts)` takes no local state; the saved-game question (`… (saved here) with … (from the file)?`) is built in `main.js` with `describeGame`, which tags a review or practice game via `kindTag` from `settings.js` (since the later refactor).
- Panel code avoids `find()` on elements (a fake-DOM method) and keeps its own list of option buttons, so it works in a real browser.

## Acceptance checklist
- [x] Export everything and Export saved game download files with the documented shape and names (unit + spec)
- [x] Export saved game is disabled without a saved game; Stats button and panel work on a fresh browser (spec)
- [x] Import rejects non-JSON, foreign, wrong-version, oversized and empty files with a plain message and changes nothing (unit + spec)
- [x] Bad or unknown parts are dropped, listed in the summary, and never half-applied (unit + spec)
- [x] A game that Continue couldn't restore is never imported (unit + spec)
- [x] Replace (two clicks) and Merge work as specified; merging never mutates or loses data (unit + spec)
- [x] A saved game here is only replaced after an explicit second click; Keep my saved game leaves it alone (spec)
- [x] The start card refreshes after an import with no reload; Continue resumes an imported game (spec)
- [x] A failed storage write is reported and leaves existing data intact (unit)
- [x] Game, prefs and stats keys and versions are unchanged; existing specs pass (changed only where the Stats button's visibility is asserted)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [x] The Your data section and summary card look right at 1280 × 720 (screenshots)
