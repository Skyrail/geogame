# Milestone 4: Timer, Saved Progress, End Screen

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-3.md` for the loop this builds on.

**Status: ✅ Done** (`852c6c9` … `9996463`). Deviations are listed under "M4 changes" in `first-steps.md`.

## Goal
Complete v1 of "Find the country". A timer runs while you're answering. Progress is saved in `localStorage`, so after a reload the start card offers **Continue** or **New game**. You can **End game** early. When the game ends, a side panel shows your time, found count, accuracy, first-try count and a clickable list of missed countries that flies the map to each one.

## Starting point (end of M3, `b7bc814`)
- `js/modes/find-country.js`: `createFindCountry(countries, { rng, distanceFn })` with `current`, `triesLeft`, `hint`, `phase` (`asking | revealed | complete`), `stats { found, missed, total, remaining }`, `click`, `skip`, `next`, `isComplete`. `click` on a 3rd miss returns `{ type: 'wrong', revealed: true, targetId }`. `MAX_TRIES = 3` and `HINT_AFTER = 2` are module constants.
- `js/ui/game-panel.js`: `initGamePanel()` with `showStart`, `onSkip`, `setPrompt`, `setTries`, `setMessage`, `setHint`, `setStats`, `showNext`, `hideNext`, `showComplete` (placeholder). Exports `formatKm`, `formatStats`. The 3 tries dots are fixed in `index.html`.
- `main.js` wires the game: flash timers, `reveal()` → `flyTo(view, fitBox(countryBox(…)))`, `onNext`, `startGame`. `?seed=N`, `?debug`, `?theme=name`.
- **Changes from the M3 brief:** revealed/missed countries are **red** (`--missed`) and stay red, not amber. The reveal message is "Here is Peru". All colours are CSS variables in `css/theme.css`, overridable with `?theme=name`.
- Tests: `node --test`.

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code.
- Node built-ins only for tools and tests.
- Static site. Desktop first, Pointer Events throughout.
- One numbered step below = one commit.

## Decisions
| Topic | Decision |
|---|---|
| Score | **No points.** The result is found count + time (e.g. `180 / 198 in 42:10`), with accuracy and first-try count on the end screen |
| Timer | Counts up. Runs **only while answering** (phase `asking`). Paused while a revealed country waits for Next, while the tab is hidden or the window has lost focus, on the start card, and once the game ends |
| Time format | `m:ss` under an hour, `h:mm:ss` from an hour up. Status line: `87 / 198 found · 4 missed · 12:34` |
| Saving | One in-progress game in `localStorage`. Saved after every result and on `pagehide` / tab hidden, plus every 10 s while the timer runs |
| Reload | The start card shows **Continue** (with progress and time) and **New game**. Continue restores colours, order, current country, tries, stats and time. **The camera resets** (not saved) |
| End game | An **End game** button. Two-step inline confirm (no browser dialogs). *(Since `4547ac1`, just after M4: it lives in the pause menu as "End game and see results", see "M4 changes".)* Remaining countries, including the current one, count as **missed** but are **not coloured** |
| Accuracy | `found / total` as a percentage, plus **first try** count (found with 0 misses) |
| End screen | **Side panel docked right**; the map stays usable. Summary + missed list. Clicking a name flies the map to that country and highlights it |
| After the end | The save is cleared. A reload shows the plain start card (the result isn't kept: no personal bests in M4; since M11 each finished game goes into bests and history under `geogame.v1.stats`) |
| Ready for settings | No settings UI in M4, but **tries per country is a game option** (default 3), the save has an empty **`settings: {}`** field, and a saved game may cover **any subset of countries** (not just all 198). Later settings (tries, timer off, timed rounds, short mode, regional games) then need no new save version. See "Later" in `first-steps.md`. *(So it proved: M5–M8, M14 and the Country names option all added settings, and M10, M11 and M14 added optional save fields, still at `v: 1`.)* |

## Deliverables
```
js/modes/find-country.js   // CHANGED: maxTries option, results log, firstTry, endEarly(), toJSON(), restoreFindCountry() (since M7 the shared parts live in js/modes/round.js)
js/timer.js                // NEW: pausable timer + formatTime (pure, injectable clock)
js/store.js                // NEW: localStorage wrapper, versioned, validated, never throws
js/ui/game-panel.js        // CHANGED: tries dots from maxTries, timer in status, End game, Continue / New game start card
js/ui/end-panel.js         // NEW: right-docked end screen
js/map/render.js           // CHANGED: setCountryHighlight()
js/main.js                 // CHANGED: timer + pause rules, save/restore, end game, end panel
index.html, css/main.css, css/theme.css  // CHANGED: markup, styles, highlight colour
tests/find-country.test.mjs  // CHANGED
tests/timer.test.mjs         // NEW
tests/store.test.mjs         // NEW
tests/game-panel.test.mjs    // CHANGED: formatStats with time
```

## 1. Game logic additions (`find-country.js`, pure)
*(Since M7 (`820ebc7`) the tries, hint, log, `endEarly`, `toJSON` and the save check live in the shared `js/modes/round.js` (`createRound`, `validateRoundData`, `DEFAULT_MAX_TRIES`); `find-country.js` builds on it and still exports `createFindCountry` and `restoreFindCountry`.)*
- **Tries option.** `createFindCountry(countries, { rng, distanceFn, maxTries = 3 })`. Replace the `MAX_TRIES` / `HINT_AFTER` constants (export `DEFAULT_MAX_TRIES = 3` instead):
  - The country is revealed after `maxTries` misses.
  - The hint shows on the **last try**: after `maxTries − 1` misses, and never when `maxTries` is 1. With the default 3 this is unchanged (after the 2nd miss).
  - `game.maxTries` exposes the value for the UI.
- **Results log.** Each finished country adds `{ id, outcome, tries }`, where `outcome` is `'found' | 'missed' | 'unreached'` and `tries` is the number of counted clicks (found on the 1st try → 1; skipped → misses so far; unreached → 0).
  - `game.results` returns a copy of the log, in the order the countries were played.
  - `stats` gains `firstTry` (found with `tries === 1`). `missed` counts both `missed` and `unreached`.
- **`game.endEarly()`**: only in `asking` or `revealed`. Logs the current country (if not already logged) and every remaining one as `unreached`, sets phase `complete` and `game.endedEarly = true`. Returns `{ type: 'ended', unreached: [ids] }`. Otherwise `{ type: 'ignored' }`.
- **`game.toJSON()`** → plain data (no country objects):
  ```js
  { order: ['PER', …], index, misses, phase, log: [['PER', 'found', 1], …] }
  ```
- **`restoreFindCountry(countries, data, { maxTries = 3, …opts })`** → game, or `null` if `data` doesn't fit the current countries. Valid when:
  - `order` is a **non-empty list of known country ids with no duplicates**. It may be a subset (e.g. a future short or regional game); `stats.total` is `order.length`. Map clicks on countries outside `order` are handled as now (a wrong click on a non-target).
  - `0 ≤ index < order.length`, `0 ≤ misses < maxTries`, `phase` is `asking` or `revealed`. *(As built: `misses ≤ maxTries` is allowed when `revealed`, since the last miss reveals.)*
  - `log` covers exactly `order[0 … index−1]` (plus `order[index]` when `revealed`).
  - Anything else → `null`.
- Tests: `maxTries: 1` reveals on the first miss with no hint; `maxTries: 5` gives the hint after the 4th miss and reveals after the 5th; the default still behaves as in M3 (existing tests pass unchanged apart from the constant rename); firstTry counts only 1-try finds; skip logs `missed` with tries = misses; `endEarly` from `asking` and from `revealed` (no double log); after `endEarly`, `found + missed = total` and `click` / `skip` / `next` are ignored; `toJSON` → `restoreFindCountry` round-trip mid-game and in `revealed` gives the same `current`, `triesLeft`, `hint`, `stats` and `results`, and the restored game plays on to `complete`; a **20-country subset** order restores with `total = 20` and plays to `complete`; corrupt data (unknown id, duplicate id, empty order, index out of range, `misses ≥ maxTries`, bad phase, log mismatch) → `null`.

## 2. Timer (`js/timer.js`, pure)
```js
createTimer({ now = () => performance.now(), elapsed = 0 })
// → { start(), pause(), elapsed() /* ms */, running }
formatTime(ms)  // 0 → '0:00', 754000 → '12:34', 3723000 → '1:02:03'
```
- `start()` and `pause()` are idempotent. `elapsed()` includes the running stretch.
- Persist **elapsed ms**, never timestamps (the clock is monotonic and per-page).
- Tests with a fake clock: start/pause/start adds up; repeated `start` or `pause` changes nothing; the initial `elapsed` is respected; `formatTime` cases above, plus floor rounding (59 999 ms → `0:59`).

## 3. Store (`js/store.js`)
```js
loadGame()        // → saved object or null
saveGame(data)
clearGame()
```
- Key `geogame.v1.game`. Value: `{ v: 1, savedAt: ISO string, seed, settings: {}, elapsedMs, game: game.toJSON() }`. *(Later additions, all optional: `kind: 'review'` with `round` (M10), `kind: 'practice'` (M11) and `countdownMs` (M14). `loadGame` checks them through the exported `normaliseSave`, which the M13 importer shares; reads and writes go through internal `readKey` / `writeKey` helpers.)*
- **`settings`** is empty in M4 and is where later options go (e.g. `{ maxTries: 5 }`; since M5 it holds the game's full settings). `loadGame` turns a missing or non-object `settings` into `{}`. `main.js` passes `saved.settings.maxTries` (if any) to `restoreFindCountry`, so the default 3 applies today. *(Since M5 `main.js` runs `normaliseSettings(saved.settings)` first.)*
- Never throws: wrap every `localStorage` call in `try/catch` (private mode, quota, JSON errors). Bad JSON or `v !== 1` → `null` and remove the key.
- Takes an optional `storage` argument (defaults to `localStorage`) so tests can pass a `Map`-backed fake. *(`saveGame` returns `false` when storage refuses the write.)*
- Validation against the country data lives in `restoreFindCountry`, not here. If it returns `null` (e.g. `countries.json` changed), `main.js` calls `clearGame()` and shows the plain start card.
- Tests: round-trip (including `settings`); missing key → `null`; missing `settings` → `{}`; bad JSON → `null` and key removed; wrong version → `null`; a storage whose `setItem` throws doesn't throw.

## 4. Game panel changes (`game-panel.js`, markup, CSS)
- **Tries dots:** `setTries(left, max = 3)` builds `max` dots if the count differs, then fills `left` of them. Remove the hard-coded dots from `index.html` (or keep 3 as the initial markup, rebuilt when needed).
- **Status line:** `formatStats({ found, missed, total }, ms)` → `87 / 198 found · 4 missed · 12:34`. Add `setTime(ms)` that updates only the time part, called about once a second while running. While the timer is paused (on reveal), dim the time (`.paused` class).
- **End game button:** small, low-emphasis, at the end of the actions row. First click changes its label to **Sure? End game** for 3 s; a second click within that window calls `onEndGame`. Hidden in `complete`. *(Removed from the game panel in `4547ac1`: End game is now in the pause menu (`js/ui/pause-menu.js`) with the same two-click "Sure? End game", via `confirmable` in `js/ui/confirm.js` (`CONFIRM_MS = 3000`).)*
- **Start card:** `showStart({ onPlay, saved })`. With no `saved`: as now. With `saved = { found, missed, total, elapsedMs }`:
  ```
  Find the country
  Game in progress: 87 / 198 found · 4 missed · 12:34
  [Continue]  [New game]
  ```
  Continue is autofocused. `onContinue` / `onNewGame` callbacks. New game needs no confirm (it's an explicit choice). *(Since M7 the line names the mode, e.g. `Game in progress (Find the country): …`, built by `formatSavedLine`.)*
- Remove the M3 placeholder `showComplete`; the end panel replaces it. When the game ends, hide the game panel.

## 5. End panel (`js/ui/end-panel.js`, markup, CSS)
Docked right, full height, ~320 px wide, scrolls on its own. Map clicks to the left still pan and zoom. Move the zoom buttons left of the panel while it's open (or to the left edge) so they don't overlap.
```
All done!                     (or "Game ended" after End game)
Time          42:10
Found         180 / 198 (91%)
First try     142
Missed        18

Missed (12)
  Burundi
  Eswatini
  …
Not reached (6)               (only after End game)
  …
[Play again]
```
- `showEnd({ stats, timeMs, endedEarly, missed: [{ id, name }], unreached: [{ id, name }] }, { onSelect, onPlayAgain })` and `hideEnd()`. *(Later options: `settingsLine` and `showTime` (M5), `showFlags` / `flagUrl` (M8), `kind`, `shaky` / `showShaky`, `reviewCount` and `onReview` (M10), `newBest` and `bestText` (M11). `percent` and `sortByName` are exported.)*
- Percentage: `Math.floor(found / total * 100)`, so 197 / 198 shows 99%, not 100%.
- Lists sorted alphabetically (`localeCompare` with `'en'`). Each name is a `<button>`; the selected one gets `aria-current="true"`. Empty "Missed" list shows "None. Perfect game!" *(As built: "None." after End game.)*
- `role="region"` with `aria-labelledby` the heading; focus the heading when it opens.
- **Select:** `onSelect(id)` → `main.js` flies to the country (`fitBox(countryBox(…))`; as built it fits the map area left of the panel, now via `vp.fitClear`) and calls `setCountryHighlight(svg, id)`.

## 6. Highlight (`render.js`, CSS)
- `setCountryHighlight(svg, id | null)`: sets `data-highlight` on every element with that id (paths and microstate rings) and clears it from the previous one. It's a **separate attribute** from `data-state`, so it never clobbers green/red and works on uncoloured "not reached" countries.
- CSS: thick outline in a new `--highlight` theme variable (plus a gentle pulse, off under `prefers-reduced-motion`). Make sure highlighted outlines draw above their neighbours (move the element to the end of its group, or draw a copy in a top layer, whichever is simpler with the 3 world copies). *(As built: each marked element moves to the end of its group.)*

## 7. Wiring (`main.js`)
- **Timer rules:** one `syncTimer()` called on every relevant change. It runs the timer only when `game.phase === 'asking'` **and** `document.visibilityState === 'visible'` **and** `document.hasFocus()` **and** no overlay is open (since `4547ac1` that includes the pause menu; since M14 it drives the per-country countdown too). Hook it to `visibilitychange`, `focus`, `blur`, every game result, Next, Continue and the end.
- **Save:** `persist()` = `saveGame({ seed, settings, elapsedMs: timer.elapsed(), game: game.toJSON() })` (now also `kind`, `round` and `countdownMs`), where `settings` is `{}` for a new game and the saved object for a continued one. Call it after every result that changes state (correct, wrong, reveal, skip, next), on `pagehide`, on `visibilitychange` → hidden, and every 10 s while the timer runs. Don't save `ignored` clicks.
- **Load:** on start, `loadGame()` → `restoreFindCountry(countries, saved.game, { maxTries: saved.settings.maxTries })`. If that works, `showStart` with Continue / New game; otherwise `clearGame()` and the plain card.
  - **Continue:** reset the view; apply colours from `game.results` (`found` → `correct`, `missed` → `missed`); restore the timer from `elapsedMs`; then, if phase is `asking`, `showPrompt()`, or if `revealed`, show "Here is X" and Next **without** flying.
  - **New game / Play / Play again:** `clearGame()`, then today's `startGame()` (now `beginGame()`, shared with review and practice; Play again goes back to the start card since `cf8fe56`). The seed comes from the URL as now (a saved game keeps its own order, so `?seed` doesn't matter for Continue).
- Use `game.maxTries` everywhere the UI needs the try count (dots), not a literal 3, and `game.stats.total` for the total, not 198.
- **End game:** `game.endEarly()`, then the end flow. *(Now from the pause menu.)*
- **End flow** (all countries done or ended early): pause the timer, `clearGame()`, hide the game panel, `showEnd` with lists built from `game.results`. Map clicks are already ignored in `complete`. Play again → `hideEnd()`, clear the highlight, new game. *(As built, after `cf8fe56`: Play again returns to the start card.)*
- **Debug:** add the timer (running / paused, elapsed ms) and a **Clear save** button.

## Acceptance checklist
Checked in the built-in browser (`?seed=42&debug`), with synthetic `countryclick` events for speed.
- [x] The timer runs while answering and shows in the status line; it pauses on reveal (dimmed), when the tab is hidden and when the window loses focus, and resumes after.
- [x] Reload mid-game: the start card shows the progress and time; Continue restores every green/red country, the current name, the tries, the hint (if after the 2nd miss) and the time. The camera starts at the default view.
- [x] Reload while a country is revealed: Continue shows "Here is X" with Next.
- [x] New game from that card starts fresh; reload then offers Continue for the *new* game.
- [x] A corrupt or out-of-date save (edit it by hand in DevTools) falls back to the plain start card without errors.
- [x] The saved value contains `settings: {}`; a save with `settings: { maxTries: 5 }` (edited by hand) continues with 5 dots and a reveal after the 5th miss.
- [x] A save trimmed by hand to a 20-country `order` (with a matching `log`) continues, shows `N / 20` and ends after those 20.
- [x] End game needs two clicks; the remaining countries count as missed, stay uncoloured and appear under "Not reached".
- [x] A finished game opens the end panel with the correct time, found / total, percentage, first-try count and missed list; the map stays pannable beside it.
- [x] Clicking a name in the lists flies there and highlights it (including microstates and countries across the seam, e.g. Tuvalu, Fiji); a new click moves the highlight.
- [x] After the end, a reload shows the plain start card. Play again clears colours and the highlight.
- [ ] `?seed=42` still gives a fixed order. `prefers-reduced-motion` jumps instead of flying and turns off the pulse. *(Seed checked; reduced motion not checked in the browser.)*
- [x] `node --test` passes. No console errors.

Note: hand-edit the save from the start card (or DevTools with the game closed). Mid-game, the `pagehide` save on reload overwrites the edit.

## Suggested commit order
1. `find-country.js`: `maxTries` option (replacing the constants) + tests.
2. `find-country.js`: results log, `firstTry`, `endEarly`, `toJSON`, `restoreFindCountry` (subset orders allowed) + tests.
3. `timer.js` + tests.
4. `store.js` (with `settings`) + tests.
5. Game panel: tries dots from `maxTries`, time in the status line, End game button, Continue / New game start card (not wired).
6. `setCountryHighlight` + `--highlight` theme variable and CSS.
7. `end-panel.js` + markup/CSS (static, not wired); remove the M3 placeholder.
8. Wire in `main.js`: timer rules, save/restore, Continue / New game, End game, end flow, list → fly + highlight.
9. Debug additions (timer, Clear save), README (saving, end screen), tick the checklist, mark M4 done in `first-steps.md`.

## Out of scope (v2+)
Settings UI (tries, timer off, timed rounds, short mode, regional games), export/import of saves, personal bests and game history, review-missed round, flags, sharing results, touch gestures, other modes, labels, sounds, cross-browser testing.
