# Milestone 11: Personal bests, history and practice

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-10.md` + `design/milestone-10-notes.md` for what existed before (M10 must be ✅ Done: this milestone reuses its fixed-set games and the save's `kind` field).

**Status: ✅ Done** (as-built notes: `design/milestone-11-notes.md`).

## Goal
Give players a reason to replay and a way to target what they don't know:
- **Personal bests** per set of options, with **New best!** on the end screen and the standing best on the start card.
- **Game history:** the last 20 games, in a **Stats** panel opened from the start card.
- **Per-country record:** how often each country was missed or shaky, per mode, feeding a **Most missed** list and a **Practise your weakest** game.
- **Reset stats** (two-click confirm).

Each step ships its specs and unit tests (M9 workflow).

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages. Static site, desktop first, Chromium for specs.
- Stats live in their **own** `localStorage` key; the game save and prefs keys and versions don't change.
- The stats module is pure (no DOM, no storage) apart from a thin load/save wrapper that, like `store.js`, never throws.
- One numbered step = one commit, with its specs and unit tests.

## Decisions
| Topic | Decision |
|---|---|
| Storage | `geogame.v1.stats` → `{ v: 1, bests: { [key]: best }, history: [entry, …], countries: { [mode]: { [id]: [seen, missed, shaky] } } }`. Bad JSON, a wrong version or a bad shape → start fresh (drop the key). Written only when a game ends. |
| Best key | `mode|level|region|count|tries`: level is `-` for modes without one; region `world` or the region id; count `all` when `null` or ≥ the region's size, else 10/20/50. E.g. `name|hard|europe|all|3`, `find|-|world|20|1`. The timer is **not** part of the key. (Since M14 a countdown per country is, as a last segment only when on: `name|hard|europe|all|3|t20`.) |
| Which games set a best | `kind: 'game'` that **finished** (not ended early). Reviews, practice games and ended-early games go in the history only. |
| Best record | `{ found, total, firstTry, timeMs (null if the timer was off), date, line }` (`line` = the settings line at the time, so the Stats panel can list it without rebuilding it). |
| Better than | More found; tie → more first-try; tie → a time beats no time, and a faster time beats a slower one; still tied → keep the old one. The first finished game on a key is a best. |
| End screen | **New best!** badge next to the title when the game set one. Otherwise, if a best exists for the key, a **Best** row in the summary (`47 / 49 · 41 first try · 12:03`, no time if it has none). Nothing for reviews/practice. |
| Start card | Under the intro: `Best: 47 / 49 · 41 first try · 12:03` for the options currently selected, or `No best yet for these options`. Updates when any option changes (the card already knows region sizes from `regionOptions`). |
| History | Newest first, capped at **20**. Every game that ends (all kinds, ended early too) adds `{ date, line, mode, kind, found, total, firstTry, missed, timeMs, endedEarly, best }`. |
| Per-country record | Per mode (finding a country and picking its flag are different skills). From `results` when a game ends: found on the first try → seen+1; found later → seen+1, shaky+1; missed → seen+1, missed+1; unreached → nothing. Reviews and practice **do** count (it's all practice data). |
| Weakest | Within the selected mode and region: countries with `missed + shaky > 0`, scored `(missed + 0.5 × shaky) / seen`, highest first; ties → more seen, then name. Top **10** (`WEAKEST_COUNT`; fewer if fewer qualify). Pure `weakest(stats, mode, poolIds, n)` (as built with an optional fifth `nameOf` for the name tie-break). |
| Practise your weakest | Start card button **Practise your weakest N** (secondary), shown when N ≥ 1 for the selected mode + region. Starts an M10 fixed-set game with `kind: 'practice'` and the card's options (count ignored). Settings line `Practice · …`; end screen **Practice done!** / **Practice ended**, and the usual **Review** button. Never sets a best. |
| Stats panel | **Stats** button on the start card (secondary, only when there are any stats; since M13 always shown, so Import is reachable on a fresh browser). Opens a panel over the start card (dialog semantics, Esc or **Close** returns, focus goes back to the Stats button). Sections: **Bests** (newest first: line, result, date), **Recent games** (the 20: date, line, result, badges *Best*, *Review*, *Practice*, *Ended early*), **Most missed** (a mode select defaulting to the card's mode, the 10 weakest across the world with flags and `missed 3 of 5`, plus `· shaky 1` when there are shaky finds), **Reset stats**. (Since M13 a **Your data** section too: export and import.) |
| Reset | Two clicks (**Reset stats** → **Really reset?**, reverts after about 3 s, like the pause menu). Clears only `geogame.v1.stats`; the save and prefs stay. The panel then shows its empty state. (As built the two clicks are the shared `confirmable` in `js/ui/confirm.js`, `CONFIRM_MS` = 3000, which the pause menu also uses; since M13 Reset stats is disabled when there are no stats.) |
| Dates | Stored ISO; shown with `Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })` → `28 Nov, 18:15`. Formatter takes a `Date` so unit tests are fixed. (As built `formatDate(date, timeZone)` takes a `Date` or an ISO string; `timeZone` is for tests.) |
| Recording | Once per game, in `showEnd()` (the only place a game ends). Unit test the pure `recordGame(stats, summary)` → `{ stats, newBest }`. |
| Debug | Debug panel gets a **Clear stats** button. `window.__geogame` is unchanged (M12 later adds `target().capital`); specs read the DOM and seed stats with an `injectStats` helper (`addInitScript` writing the key). |

## Deliverables
```
js/stats.js                  // pure: bestKey, isBetter, recordGame, weakest, formatBest, formatDate (+ parseStats, emptyStats, hasAnyStats)
js/store.js                  // STATS_KEY, loadStats / saveStats / clearStats (never throw)
js/ui/end-panel.js           // New best! badge, Best row
js/ui/game-panel.js          // start card best line (bestLine), Practise button, Stats button
js/ui/stats-panel.js         // Bests, Recent games, Most missed, Reset
js/main.js                   // record in showEnd, practice game, panel wiring
js/debug.js                  // Clear stats button
index.html, css/main.css
tests/stats.test.mjs, tests/store.test.mjs (+), tests/stats-panel.test.mjs, tests/end-panel.test.mjs (+)
e2e/helpers.mjs (+ injectStats), e2e/bests.spec.mjs, e2e/practice.spec.mjs, e2e/stats-panel.spec.mjs
README.md
```

## Steps
1. **Stats core + storage.** ✅ (`de3dfa1`) `js/stats.js` and the store wrapper. Unit tests: key building (count `all` when ≥ region size, level `-`), every `isBetter` tie rule, history cap 20, per-mode country counts (unreached ignored), reviews/practice/ended-early never set a best, `weakest` scoring and ties, corrupt storage → fresh.
2. **Record on end + end screen.** ✅ (`5056f2b`) Record in `showEnd`; **New best!** / **Best** row. Specs: first finished game → New best!; a worse replay (seeded, one deliberate miss) → Best row with the old result; ended early → neither; a review → neither.
3. **Start card best line.** ✅ (`f811073`) Specs: with injected stats, the line matches the selected options and changes when region, count, tries or level change; timer on/off doesn't change it.
4. **Practise your weakest.** ✅ (`69041d4`) Button and practice game. Specs: hidden with no record; injected record → **Practise your weakest 3** asks exactly those 3 (`__geogame.target()`), settings line `Practice ·`, no best set, Review offered after a miss; region filter (a Europe card ignores weak African countries); save/Continue of a practice game.
5. **Stats panel + reset.** ✅ (`fb8ac9c`) Specs: Stats hidden with no stats (since M13 the button is always shown and the spec checks the empty panel instead); panel lists bests, recent games with badges, and most missed for the chosen mode; Esc closes and focus returns; Reset needs two clicks, clears stats, leaves a saved game's Continue in place. Quick look in the built-in browser (long lists scroll inside the panel at 1280 × 720).
6. **Debug + docs.** ✅ (`3a2e729`, `5698abd`) Clear stats button; README (Bests, Stats, Practice), `first-steps.md` (M11 row and changes, game summary, remove the items from "Later"), `design/milestone-11-notes.md`.

## Acceptance checklist
- [x] Stats in `geogame.v1.stats`, never throws, corrupt data starts fresh (unit)
- [x] Best key and better-than rules as in Decisions (unit)
- [x] Only finished normal games set bests (unit + spec)
- [x] End screen: New best! or Best row (spec)
- [x] Start card best line follows the selected options (spec)
- [x] History keeps the newest 20, all kinds, with badges (unit + spec)
- [x] Per-country record per mode; Most missed shows the weakest 10 (unit + spec)
- [x] Practise your weakest: right countries, region-filtered, `Practice ·`, no best, save/Continue (spec)
- [x] Reset stats: two clicks, clears stats only (spec)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [x] Stats panel and start card additions fit 1280 × 720 (look)

## Known quirks (accepted)
- Stats are per browser (like saves). Export/import (in "Later") becomes more useful after this. (Done in M13: Export / Import in the Stats panel's Your data section.)
- Short-mode bests (`count` 10/20/50) are over a random subset, so they're luck-sensitive; they're still kept separate from full games.
- Changing a region's membership in `js/regions.js` keeps old bests under the same key.

## Out of scope (later)
Export/import (done in M13), charts or trends, per-region best tables on the map, spaced repetition, syncing between devices.
