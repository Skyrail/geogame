# Milestone 13: Export / import

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-11.md` + `design/milestone-11-notes.md` for the stats this exports (M11 is ✅ Done). M12 (capitals) can land before or after this: nothing here depends on it, but the game-validation step must use whatever modes exist when it is built.

**Status: ✅ Done** (as-built notes: `design/milestone-13-notes.md`).

## Goal
Download the player's data as a JSON file and load it back, so a saved game, settings and stats survive a cleared browser, a new machine or a different browser. Two exports: **everything** (game, settings, stats) or **just the saved game**. Import shows what the file holds, then applies it.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site, desktop first, Chromium for specs. The download is a `Blob` plus an `<a download>`; the upload is an `<input type="file">`. Nothing leaves the browser.
- No new `localStorage` keys and **no change to the game, prefs or stats versions**. The export file has its own version.
- The transfer logic is pure (`js/transfer.js`: no DOM, no storage) and never throws. Every part of an imported file goes through the same checks as a value read from `localStorage`.
- Importing never half-applies: a part is applied whole or not at all.
- One numbered step = one commit, with its specs and unit tests (M10 workflow; no `waitForTimeout`).

## Decisions
| Topic | Decision |
|---|---|
| File | `{ app: 'geogame', v: 1, kind: 'everything' \| 'game', exportedAt (ISO), game?, prefs?, stats? }`. `game` is the saved game exactly as `loadGame` returns it from storage (its own `v`, `savedAt`, `kind`, `round`, `settings`, `game`); `prefs` is `{ settings }` as saved; `stats` is the stats object (its own `v: 1`). A `game` export holds only `game`. Parts that don't exist (no saved game, no stats yet) are left out. |
| Export buttons | Two, in a new **Your data** section of the Stats panel: **Export everything** and **Export saved game**. The second is disabled when there is no saved game. Both read what is in `localStorage` now (a live game is saved there on every answer, and by the pause menu's Save). Export everything with nothing to export still works (a file with prefs only). |
| Stats button | The start card's **Stats** button is now **always shown** (it was hidden until there were stats), because Import has to be reachable on a fresh browser. The panel keeps its empty state for Bests, Recent games and Most missed; **Reset stats** is disabled with no stats. Existing specs that assert the button is hidden change accordingly. |
| File names | `geogame-2026-11-28.json` (everything) and `geogame-game-2026-11-28.json` (saved game), local date. The clock is injectable so tests are fixed. |
| Import | **Import…** in the same section opens the file chooser (`.json`). The file is read as text (rejected over 2 MB), parsed, validated, and a **summary card** replaces the section's body: what the file holds in plain words (`Stats: 34 games, 5 bests`, `Saved game: Name the capital (medium), 12 of 50`, `Settings`, exported date), anything left out and why, then the actions below. **Cancel** changes nothing. |
| Bad files | Rejected with one plain message, nothing applied: not JSON, not an object, `app` isn't `geogame`, `v` isn't 1 (`This file is from a different version of the game`), over 2 MB, or nothing usable inside. Otherwise each part is validated separately and **bad or unknown parts are dropped and listed** in the summary (`Left out: saved game (unknown mode "capital-xyz")`). Stats are all-or-nothing, as `parseStats` already is. |
| Game validation | A game part is valid only if `loadGame`'s shape checks pass, its `settings.mode` is a known mode, **and** that mode's restore function accepts it (the same code Continue uses, run as a dry run by `main.js` and passed to the pure parser as a `canRestore(save)` callback). So a damaged or stale game can never be applied. |
| Settings | Applied by replacing the stored prefs with `normaliseSettings(settings)`; the start card's controls update straight away. No merge. |
| Stats: Replace or Merge | When the file has stats **and this browser already has some**, the summary offers **Replace** and **Merge** (no default highlighted). With none here, a single **Import** (it is a replace). **Replace** needs the usual two clicks (**Really replace?**, reverts after about 3 s). **Merge** (`mergeStats(local, imported)`): bests per key keep the better by `isBetter` (ties keep the local one); history is the union, de-duplicated by `date` + `line`, newest first, capped at 20; per-country counts add `[seen, missed, shaky]` per mode and id. Merging the same file twice double-counts the per-country counts; the summary notes this ("Merge adds the counts"). |
| Saved game | A file with a game and **no** saved game here: applied. With one here: the summary names both (`Replace Find the country, 7 of 49 (saved here) with Name the capital, 12 of 50 (from the file)?`) and needs a two-click **Replace saved game**; **Keep my saved game** skips only that part. A game-only file shows just this choice. After import the start card offers Continue for whichever game is saved. |
| After applying | A one-line confirmation in the panel (`Imported: stats (merged), settings, saved game`). The start card refreshes (Continue / New game, Best line, Practise button, option controls) without a reload. The pause menu's saved state is unaffected. |
| Errors | The read, parse and apply paths never throw; a failed `localStorage` write (full or blocked) reports `Couldn't save that: the browser refused to store it` and leaves what was there. |
| Debug | None needed. Specs seed data with the existing `injectStats` helper and the game save helpers. |

## Deliverables
```
js/transfer.js              // NEW, pure: buildExport, parseImport, mergeStats, describeImport, describeGame, exportFileName
js/store.js                 // CHANGED: normaliseSave (shared with the importer), readExportParts (raw parts for export) and applyImport (writes validated parts, all or nothing) — keys and versions unchanged
js/ui/download.js           // NEW: downloadText (Blob + <a download>, URL revoked afterwards)
js/ui/stats-panel.js        // CHANGED: "Your data" section: export buttons, Import…, summary card, confirms
js/ui/game-panel.js         // CHANGED: Stats button always shown
js/main.js                  // CHANGED: wires export/import, supplies canRestore, refreshes the start card
index.html, css/main.css    // CHANGED: the section and the summary card
tests/transfer.test.mjs, tests/download.test.mjs   // NEW
tests/stats-panel.test.mjs, tests/store.test.mjs   // CHANGED
e2e/data-export.spec.mjs, e2e/data-import.spec.mjs // NEW; plus changes to stats-panel.spec.mjs
README.md
```

## Steps
1. **`js/transfer.js` (pure) + tests.** `buildExport({ game, prefs, stats }, kind, now)` → the file object (parts that are `null` are left out); `exportFileName(kind, date)`; `parseImport(text, { canRestore })` → `{ ok: false, error }` or `{ ok: true, parts: { game?, prefs?, stats? }, left: [reasons], exportedAt }` with parts already normalised through `loadGame`'s checks (factor them out of `store.js` into a pure function both use), `normaliseSettings` and `parseStats`; `mergeStats(a, b)`; `describeImport(parts)` → the summary lines (as built; the saved-here comparison uses `describeGame` in `main.js`). Tests (rule-based, fake data): round trip (export → parse → same parts); non-JSON, arrays, wrong `app`, wrong `v`, over-size text, empty object; a bad game part is dropped and listed while stats still import; unknown mode dropped; `canRestore` returning false drops the game; settings with junk values come back normalised; `mergeStats` keeps the better best and the local one on a tie, de-duplicates history and caps it at 20 newest first, adds per-country counts, never mutates its inputs, and merging with empty stats returns an equal copy; the file name for both kinds on a fixed date; nothing in the module touches the DOM, storage or the clock (the date is passed in).
2. **Export UI.** The **Your data** section in the Stats panel with **Export everything** and **Export saved game** (disabled without a save), `Blob` + `<a download>` (revoke the URL afterwards), Stats button always shown, Reset stats disabled when empty. `store.js` helpers to read the raw parts. Unit tests for the panel pieces on the fake DOM. Specs (`page.waitForEvent('download')`): everything export has the three parts and the right name pattern; game export has only `game`; the game button is disabled with no save; export with no stats still downloads; the Stats button is visible on a fresh browser and the panel shows its empty state.
3. **Import UI.** **Import…**, the file input, the summary card, Replace / Merge / Import, the saved-game choice, confirmations, the start-card refresh, error messages. `main.js` supplies `canRestore` (a dry-run restore per mode). Specs (`setInputFiles` with a buffer, built from a real export so the format can't drift): fresh browser imports everything and the start card shows Continue, the Best line and the remembered options; a wrong-version file, a non-JSON file and an empty object each show a message and change nothing; an unknown-mode game is left out and named while stats import; Cancel changes nothing; with existing stats the card offers Replace and Merge, and Merge keeps the better best and adds counts (assert from the Stats panel); Replace needs the second click; a saved game here plus one in the file asks, **Keep my saved game** keeps it and **Replace saved game** swaps it; a game-only file imported then Continue resumes at the right question; importing leaves the stats key untouched when the file has no stats.
4. **Docs.** README (a Your data section: what's exported, the file format, merge rules, the 2 MB limit), `first-steps.md` (M13 row to Done, M13 changes, file layout, remove Export / import from "Later"), `design/milestone-13-notes.md`.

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
- [x] The Your data section and summary card look right at 1280 × 720 (look)

## Known quirks (accepted)
- Merging the same file twice double-counts per-country records (bests and history de-duplicate). The summary says Merge adds the counts.
- History is capped at 20, so a merge keeps only the 20 newest of the union.
- Stats are all-or-nothing on import: one malformed entry drops the whole stats part (as `parseStats` already does for storage).
- The saved game exported is what's in `localStorage`, so a game that hasn't yet saved its latest answer isn't included; pausing and choosing Save always writes it.
- An exported file isn't encrypted or signed; anyone can edit it, which the validation is there to survive.

## Out of scope (later)
Syncing between devices, cloud backup, exporting a single mode's stats, CSV export, importing from other apps, auto-export reminders, a file-drop target on the start card.
