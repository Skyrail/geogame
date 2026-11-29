# Milestone 18: as-built notes

Companion to `design/milestone-18.md` (the brief; treat this milestone as ✅ Done). Commits: 1 alt names, 2 guessed names, 3 flag hint, 4 Match the flags logic, 5 the tray, 6 wiring and specs, 7 docs.

## Results
- `node --test`: **482** passing (463 after step 3). `npm run e2e`: **216** passing (200 after step 3), source and `dist/` alike.
- New specs: `alt-names`, `guess-labels`, `flag-hint`, `flag-match` (11), `touch-flag-match`; `start-card` and `touch-layout` cover the seventh tile and mode.

## Deviations and findings
- **`round.js` is unchanged.** Its saved shape (`index`, one `misses`, a log of exactly the resolved prefix) assumes one current country in order, so a player-chosen current would have meant a second code path through every function. `flag-match.js` has its own small core with the same surface (`current`, `stats`, `results`, `isComplete`, `endEarly`, `toJSON`, …) and reuses `newRoundData`, the log shape and the shaky/missed rules. Its save holds `{ order, log, misses: { id: n }, selected }`; `restoreFlagMatch` rejects anything inconsistent.
- **The seventh tile is last** (centred), not "after Pick the flag": the brief asked for both an order and a centred last tile, and the centred layout needs it last. `MODE_OPTIONS` ends with `'flag-match'`.
- **Revealed flags resolve at once** (no Next) and the camera stays where it is. The brief had it fly to the country; that zoomed in on every miss and then back out on the next click, which looked like an inconsistent zoom, so it was removed.
- **A map click with no flag selected is free**, so a stray click can't cost the first flag a try. A dragged flag selects itself on a free drop.
- **Skip** now uses the id the game returns (`r.id`) for every mode; in Match the flags the skipped flag isn't the current one afterwards.
- **Countdown:** `hasCountdown(mode)` in `settings.js` hides the row, drops it from the settings line and best key, and `forMode()` zeroes it when a game starts. A saved preference for it is kept for the other modes.
- **Pick the flag has no first-letter hint** (from the earlier bug report), since its country is already named on the map.
- Guess labels are in a second `.guess-labels` group per world copy (sized by `updateLabels` even when the Country names overlay is off); `renderLabels` keeps them across a map rebuild.
- The start card scrolls inside when a short window can't fit its seven tiles with Options open (from M17); at 1280 × 720 it fits for the first six modes and scrolls slightly for the longest.
- `e2e/helpers.mjs`: `chooseSettings` takes `flagHint`; `optionRow` is exported. The flag-match specs hide the `?debug` panel, which covers Iceland.

## Acceptance checklist
- [x] New alt names accepted, no collisions (unit + spec)
- [x] Guessed countries named until the next question, Name the country and Name the capital (unit + spec)
- [x] Flag hint: Off by default, Find only, separate bests, saved and continued (unit + spec)
- [x] Match the flags plays by drag and by select-then-click, desktop and touch (spec; the touch spec taps)
- [x] Per-flag tries, free drops, reveal, Skip and hint (unit + spec)
- [x] Save and Continue, review, bests and stats for Match the flags (unit + spec; practice shares the review path, not separately specced)
- [x] Seven tiles fit 1280 × 720 with Options open and the phone layouts (spec)
- [x] The other six modes behave as before (existing specs pass; the start-card spec gained the seventh tile)
- [x] `node --test`, `npm run e2e`, `npm run e2e:dist` pass
- [x] Looked at: the tray at 1280 × 720 and on a 390 × 844 phone (the drag ghost itself only seen through the Esc spec)

## Known gaps
- A drag on a touch screen is not specced (only tap-to-select); the Pointer Events path is the same one the mouse specs drive.
- No separate spec for "Practise your weakest" in Match the flags.
