# Milestone 11: as-built notes

Companion to `design/milestone-11.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M11 changes" in `design/first-steps.md`.

## Commits
1. `de3dfa1` Stats core and storage. 2. `5056f2b` Record on end, New best! and Best row. 3. `f811073` Start card best line. 4. `69041d4` Practise your weakest. 5. `fb8ac9c` Stats panel and reset. 6. `3a2e729` Debug Clear stats, then `5698abd` docs.

## Results
- `node --test`: **285** passing. `npm run e2e`: **79** specs passing. No `waitForTimeout`.

## Deviations and findings
- **`bestLine`** (start card text) lives in `game-panel.js`, not `stats.js`: it is UI wording. `stats.js` keeps `formatBest`.
- **`weakest(stats, mode, poolIds, n, nameOf)`** has an optional fifth argument so the "then by name" tie-break can use real names.
- **`parseStats`** validates the shape strictly (versions, counts, history length 20, `[seen ≥ 1, missed, shaky]`); anything else starts fresh and drops the key.
- **Practice** shares `startFixedSet` with Review (both now go through `main.js`'s `beginGame`, as New game does); the save's `kind` enum is `'game' | 'review' | 'practice'` (a practice save has no `round`). The Practise button also shows next to Continue / New game, and starting one replaces the save, like New game.
- **Best row** shows only for finished normal games that did not set a best (reviews, practice and ended games: neither badge nor row).
- **End panel** gained a `.ep-head` wrapper so the badge sits beside the title.
- **Stats panel** closes with Esc (it stops the key reaching the pause handler), the scrim or Close; focus returns to the Stats button, or to Continue/Play when Reset has hidden it (since M13 the Stats button is always shown, so focus always goes back to it, via `panel.focusStart()`). The start card's buttons now wrap.
- **Reset's two clicks** were later shared with the pause menu as `confirmable` in `js/ui/confirm.js` (`CONFIRM_MS` = 3000).
- **Fake DOM** (`tests/helpers/fake-dom.mjs`) records listeners (`emit`) and focus calls, for the panel's unit tests.
- **Debug Clear stats:** the start card's scrim covers the debug panel, so its spec dispatches the click.
- **Look at 1280 × 720:** checked with a screenshot of the Stats panel with 6 bests, 20 games and 12 missed countries: the body scrolls inside the card and the title and buttons stay in view; the start card with Practise and Stats fits.

## Acceptance checklist
- [x] Stats in `geogame.v1.stats`, never throws, corrupt data starts fresh (unit)
- [x] Best key and better-than rules (unit)
- [x] Only finished normal games set bests (unit + spec)
- [x] End screen: New best! or Best row (spec)
- [x] Start card best line follows the selected options (spec)
- [x] History keeps the newest 20, all kinds, with badges (unit + spec)
- [x] Per-country record per mode; Most missed shows the weakest 10 (unit + spec)
- [x] Practise your weakest: right countries, region-filtered, `Practice ·`, no best, save/Continue (spec)
- [x] Reset stats: two clicks, clears stats only (spec)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [x] Stats panel and start card additions fit 1280 × 720 (look)
