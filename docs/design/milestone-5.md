# Milestone 5: Game Settings

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-4.md` (plus "M4 changes" in `first-steps.md`) for what exists.

**Status: ✅ Done** (see "M5 changes" in `first-steps.md`)

## Goal
Players choose how to play before a game starts: **tries per country** (1–5), **timer on/off** and **short mode** (10, 20 or 50 random countries instead of all 198). The options sit in a collapsible "Options" section on the start card and are remembered between visits. Each game keeps the settings it started with, in its save.

## Starting point (end of M4, `4547ac1`)
- `js/modes/find-country.js`: `createFindCountry(countries, { rng, distanceFn, maxTries })` and `restoreFindCountry(countries, data, { maxTries, … })`. Subset `order`s already restore and play (`stats.total = order.length`). The hint shows on the last try and never when `maxTries` is 1.
- `js/store.js`: `loadGame` / `saveGame` / `clearGame`, key `geogame.v1.game`, value `{ v: 1, savedAt, seed, settings, elapsedMs, game }`. `settings` is always `{}` today. `loadGame` turns a missing or bad `settings` into `{}`. It takes an optional `storage` argument.
- `js/main.js`: `newGame()` sets `settings = {}`; `showStartCard()` reads `saved.settings.maxTries` (if a positive integer) for `restoreFindCountry`; `persist()` saves `settings`. `syncTimer()` drives the timer and the `.paused` dimming. The pause menu shows `formatStats(game.stats, timer.elapsed())`.
- `js/ui/game-panel.js`: `showStart({ onPlay, saved, onContinue, onNewGame })`, `setTries(left, max)`, `setStats`, `setTime`, `setPaused`. The intro line in `index.html` says "3 tries each." (hard-coded).
- `js/ui/end-panel.js`: `showEnd({ stats, timeMs, endedEarly, missed, unreached }, …)`, always with a Time row.
- Tests: `node --test`.

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code.
- Node built-ins only for tools and tests.
- Static site. Desktop first, Pointer Events throughout.
- One numbered step below = one commit.

## Decisions
| Topic | Decision |
|---|---|
| Settings in M5 | **Tries** (1–5, default 3), **timer** (on/off, default on), **countries** (All / 50 / 20 / 10, default All). Regional games and the per-country countdown are later milestones (see `first-steps.md`) *(both since built: region in M6, the countdown as "Time per country" in M14)* |
| Shape | `settings = { maxTries: 1–5, timer: boolean, count: null \| 10 \| 20 \| 50 }`. `count: null` means all countries *(now also `region` (M6), `mode` and `level` (M7), `showFlags` (M8), `showNames` (`a6aecdc`, after M10) and `countdown` (M14))* |
| Where | Start card. A collapsed **Options** disclosure whose summary line shows the current choice, e.g. `Options: 20 countries · 3 tries · timer on` |
| Remembered | The last-chosen settings are kept in `localStorage` under a **separate key** (`geogame.v1.prefs`), saved as soon as an option changes. A reload shows them on the start card |
| Per game | A game keeps the settings it started with. They go in its save (`settings` is no longer empty). Changing options never affects a game in progress; it applies to the next **Play** / **New game** |
| Old saves | A save with `settings: {}` (from M4) continues with the defaults: 3 tries, timer on. No new save version |
| Short mode | Shuffle all countries, take the first `count`. Same `?seed` + same count → same countries in the same order. The order in a save wins over `count` (count is informational once a game exists) |
| Timer off | The time is **hidden** everywhere: status line, pause menu, start card "Game in progress" line and the end screen's Time row. It's still **counted and saved** silently (cheap, keeps the save shape the same, and is ready for later stats) |
| Tries | Dots, hint and reveal already follow `maxTries`. The intro line becomes "Click each country as its name appears. 3 tries each." built from the setting ("1 try each" for 1) |
| End screen | Adds a small settings line under the heading, e.g. `20 countries · 5 tries · timer off`, so a result is read in context |

## Deliverables
```
js/settings.js             // NEW: defaults, options, normaliseSettings, describeSettings (pure; later also triesText, kindTag and the mode lists)
js/modes/find-country.js   // CHANGED: `limit` option for short mode
js/store.js                // CHANGED: loadPrefs / savePrefs
js/ui/game-panel.js        // CHANGED: Options disclosure on the start card, timer visibility
js/ui/end-panel.js         // CHANGED: settings line, optional Time row
js/main.js                 // CHANGED: prefs → new game, settings in saves, timer-off display rules
js/debug.js                // CHANGED: show current game settings
index.html, css/main.css   // CHANGED: options markup and styles, status-line time wrapper
tests/settings.test.mjs      // NEW
tests/find-country.test.mjs  // CHANGED
tests/store.test.mjs         // CHANGED
README.md                    // CHANGED
```

## 1. Settings module (`js/settings.js`, pure)
```js
export const DEFAULT_SETTINGS = { maxTries: 3, timer: true, count: null };
export const TRIES_OPTIONS = [1, 2, 3, 4, 5];
export const COUNT_OPTIONS = [null, 50, 20, 10];   // null = all

normaliseSettings(raw)          // → a complete, valid settings object
describeSettings(settings, totalCountries)  // → 'All 198 countries · 3 tries · timer on'
```
*(Now: `DEFAULT_SETTINGS = { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: null, showFlags: true, showNames: true, countdown: 0 }`, plus `MODE_OPTIONS`, `LEVEL_OPTIONS`, `COUNTDOWN_OPTIONS` and friends. `describeSettings(settings, poolSize, totalCountries = poolSize, { kind, round, total })` since M6/M10, and the line starts with the mode: `Find the country · All 198 countries · 3 tries · timer on`. The tries part comes from `triesText(n)`, built on `plural` in `js/util.js`.)*
- `normaliseSettings`: start from `DEFAULT_SETTINGS`; take each known key only if valid (`maxTries` in `TRIES_OPTIONS`, `timer` a boolean, `count` in `COUNT_OPTIONS`). Anything else (missing, wrong type, out of range, non-object input) falls back to the default for that key. Unknown keys are dropped.
- `describeSettings`: countries part is `All N countries` for `null`, else `20 countries`; tries part is `1 try` / `N tries`; timer part is `timer on` / `timer off`. Joined with ` · `.
- Tests: `{}` and `null` → defaults; each valid value is kept; `maxTries: 0`, `6`, `2.5`, `'3'` → 3; `timer: 'no'` → true; `count: 15` → null; unknown keys dropped; `describeSettings` cases above, including `1 try`.

## 2. Short mode (`find-country.js`)
- `createFindCountry(countries, { rng, limit = null, … })` (the shuffle and cut now live in `newRoundData` in `js/modes/round.js`): shuffle as now, then keep the first `limit` countries when `limit` is a positive integer smaller than `countries.length`. Otherwise all.
- `stats.total` is then `limit`; everything else already works on `order.length`.
- Restore needs no change (a subset `order` already restores).
- Tests: `limit: 20` → `total` 20, 20 unique ids, plays to `complete` with `found + missed = 20`; same seed + same limit → same 20 in the same order; `limit: null`, `0` and `500` → all countries; a `limit: 20` game round-trips through `toJSON` / `restoreFindCountry`.

## 3. Remembered prefs (`store.js`)
```js
loadPrefs(storage?)        // → normalised settings (defaults if nothing saved)
savePrefs(settings, storage?)
```
- Key `geogame.v1.prefs`. Value `{ v: 1, settings }`.
- Same rules as the game save: never throws, bad JSON or wrong version → defaults and remove the key. Normalise with `normaliseSettings` on the way in **and** out. *(As built `store.js` also exports `PREFS_KEY`; `savePrefs` returns `false` when storage refuses the write.)*
- `loadGame` keeps returning `settings` as-is (an object); `main.js` normalises it. Leave the game key and its version alone.
- Tests: round-trip; nothing saved → defaults; bad JSON → defaults and key removed; wrong version → defaults; a partly bad stored object (e.g. `maxTries: 9`) comes back with that key defaulted; throwing `setItem` doesn't throw; prefs and game save don't overwrite each other.

## 4. Start card options (`game-panel.js`, markup, CSS)
```
Find the country
Click each country as its name appears. 3 tries each.

▸ Options: All 198 countries · 3 tries · timer on

[Play]
```
Expanded:
```
▾ Options: 20 countries · 3 tries · timer on
  Countries   [All] [50] [20] [10]
  Tries       [1] [2] [3] [4] [5]
  Timer       [On] [Off]
```
*(Since then the card has gained mode tiles (M7, M8, M12), and the disclosure a Region select first (M6), then Difficulty, Countries, Tries, Timer, Time per country (M14), Flags beside answers (M8) and Country names on map, each shown only where it applies. The intro is `introText(mode, maxTries)`.)*
- Use a native `<details>` / `<summary>` (keyboard and screen-reader support for free). Collapsed each time the card opens.
- Each row is a `<fieldset>` with a `<legend>` and radio inputs styled as a segmented control (labels as buttons, the checked one filled with `--accent`). Arrow keys move within a group (native radio behaviour). Visible focus ring.
- `showStart({ settings, totalCountries, onSettingsChange, onPlay, saved, onContinue, onNewGame })` (later also `regionOptions` (M6), `bests`, `practiceCount`, `onPractice` and `onStats` (M11)):
  - Sets the radios from `settings` and updates the summary line and the intro line ("N tries each.") from them.
  - On any change: update the summary and intro, then call `onSettingsChange(newSettings)`.
- **With a saved game** the card shows Continue / New game as now, and the Options disclosure stays below them, applying to **New game** only. The "Game in progress" line describes the saved game, using its own settings: `Game in progress: 12 / 20 found · 1 missed · 3:10` (time left out when that game's timer is off). *(Now built by `formatSavedLine`, which names the mode and any review, practice or countdown: `Game in progress (Find the country): …`.)*
- **Status line timer:** wrap the separator and time in one element (`<span id="gp-time-wrap"> · <span id="gp-time">0:00</span></span>`). Add `setTimerVisible(bool)` that hides the wrapper.
- Keep the card compact: it should still fit comfortably at 1280 × 720 when expanded.

## 5. End panel (`end-panel.js`)
- `showEnd({ stats, timeMs, endedEarly, missed, unreached, settingsLine = '', showTime = true }, …)` (later options are listed in `milestone-4.md` §5).
- `settingsLine` shows as a small muted paragraph under the heading (hidden when empty).
- The Time row is left out when `showTime` is false.

## 6. Wiring (`main.js`)
- Keep `prefs` in memory: `let prefs = loadPrefs()`. `onSettingsChange(s)` → `prefs = s; savePrefs(s)`.
- **New game / Play:** `settings = { ...prefs }` (a copy), then `createFindCountry(countries, { rng, maxTries: settings.maxTries, limit: settings.count })`. *(Now `newGame()` copies the prefs and calls `beginGame()`, which creates the game through the `MODES` table for the chosen mode.)* `persist()` already saves `settings`.
- **Continue:** `settings = normaliseSettings(saved.settings)`; pass `settings.maxTries` to `restoreFindCountry` (replacing today's integer check). This is what makes `{}` saves continue with 3 tries.
- **Timer off** (`settings.timer === false`):
  - `panel.setTimerVisible(false)` when a game starts or continues (and `true` for timer-on games).
  - The timer still runs and saves under the same rules as now (`syncTimer` unchanged).
  - Pause menu status and the start card "Game in progress" line use `formatStats(stats)` without a time.
  - `showEnd` gets `showTime: false`.
- `showEnd` also gets `settingsLine: describeSettings(settings, countries.length)` (since M6 with the pool size; now the `settingsLine()` helper in `main.js`).
- Don't change prefs from a continued game, and don't change a game's settings from the start card.

## 7. Debug and docs
- Debug panel: show the current game's settings (`describeSettings`) or "no game".
- README: a short "Options" section (what each does, that they're remembered, that a game keeps its own). Replace the "edit the save by hand to `{ "maxTries": 5 }`" note: the save's `settings` now holds `{ maxTries, timer, count }`.
- `first-steps.md`: mark M5 done, note any deviations under "M5 changes", and update the "v1 game" summary.

## Acceptance checklist
Checked in the built-in browser on the dev server (`localhost:8080`, `?seed=42&debug`), with synthetic `countryclick` events for speed.
- [x] The start card shows a collapsed Options line with the current settings; expanding it shows the three groups with the right choices checked; the intro line matches the tries choice.
- [x] Changing an option updates the summary and intro straight away. A reload shows the same choices.
- [x] Tries 1: no hint, the country is revealed on the first miss, 1 dot. Tries 5: 5 dots, the hint after the 4th miss, reveal after the 5th.
- [x] Countries 20: the status line shows `N / 20`, the game ends after 20 and the end screen shows `x / 20 (y%)`. `?seed=42` with 20 gives the same 20 countries in the same order twice. (Same order checked at the unit-test level; in the browser the game ran 20 and the end screen showed 19 / 20 (95%).)
- [x] Timer off: no time in the status line, the pause menu, the start card "Game in progress" line or the end screen. The save still has a growing `elapsedMs`.
- [x] Mid-game reload: Continue keeps the game's own settings (dots, total, timer visibility), even after the Options were changed on the start card. New game from that card uses the changed Options.
- [x] A hand-made M4-style save with `settings: {}` continues with 3 tries and the timer showing.
- [x] A corrupt prefs value (edit `geogame.v1.prefs` in DevTools) falls back to the defaults without errors.
- [x] The end screen shows the settings line under its heading.
- [x] Options are fully usable by keyboard (Tab to each group, arrows within, Enter / Space on the summary).
- [x] `node --test` passes. No console errors.

## Suggested commit order
1. `settings.js` + tests.
2. `find-country.js`: `limit` option + tests.
3. `store.js`: `loadPrefs` / `savePrefs` + tests.
4. Start card Options (markup, CSS, `showStart` changes, intro from settings) and `setTimerVisible` (not wired).
5. End panel: settings line and optional Time row.
6. Wire in `main.js`: prefs, settings into new games and saves, Continue normalises, timer-off display rules.
7. Debug readout, README, tick the checklist, mark M5 done in `first-steps.md`.

## Out of scope (later)
Regional games, the per-country countdown, personal bests and game history, review-missed round, export/import, flags, touch, other modes.
