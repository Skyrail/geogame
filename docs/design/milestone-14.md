# Milestone 14: Timed rounds

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-11.md` (bests) and `design/milestone-5.md` (settings) for what this extends. Touch support was split out as M15 (`design/milestone-15.md`).

**Status: ✅ Done** (as-built notes: `design/milestone-14-notes.md`).

## Goal
An optional **countdown per country**. When it reaches zero the country is revealed as missed, exactly as if the player had run out of tries. It works in every mode, on the same start card, rounds, saves, reviews, practice and stats.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site, desktop first, Chromium for specs.
- **No new save version, no new round outcome.** A time-out is a normal `missed` in the log, so stats, review and practice need no changes. The save gains one optional field; saves without it behave as before.
- Pure logic stays pure: the countdown module and the round's time-out method take an injectable clock / no clock at all. The DOM and the real clock stay in the shell (`main.js`, the panel).
- Existing option strings, best keys and specs are unchanged when the countdown is Off.
- One numbered step = one commit, with its specs and unit tests (M10 workflow; no `waitForTimeout`: specs use Playwright's fake clock).

## Decisions
| Topic | Decision |
|---|---|
| Setting | `settings.countdown`: seconds per country, one of `0` (Off, the default), `10`, `20`, `30`, `60`. Saved in prefs and in each game. A missing, unknown or non-numeric value normalises to `0`. A **Time per country** radio row in Options, in every mode, after Timer. |
| Independent of Timer | The existing **Timer** option still counts the whole game's time and is unaffected. Either, both or neither can be on. |
| One countdown per country | It starts when a country is asked and runs for the whole country: **wrong answers don't reset it**. It stops when the country is answered or revealed, and a new one starts at the next question. Skip stops it too. |
| When it runs | Exactly when the game timer runs: only while answering, with the page visible and focused and no overlay (pause menu, stats) open. Pausing, switching tabs or opening the pause menu freezes it; resuming continues from the same time. |
| Time's up | The country is **revealed as missed**, as after the last wrong try: red, the camera flies to it, the message is `Time's up! It's Kenya` (flag per the setting, capital/flag wording per mode), Next moves on. Tries already used are kept (`tries` in the log is the misses so far, at least 1 so a time-out with no wrong answers still reads as missed, not skipped). Typed text in Hard, a half-typed filter in Medium and a map click on the same frame as the expiry are ignored; Easy's buttons and the Pick the flag grid are disabled with the reveal. |
| Display | In the panel, a **shrinking bar and the seconds left** (`18`), turning red for the last 5 s. With reduced motion the bar steps once a second instead of animating. Hidden when the countdown is Off. Never shown after the answer. Announced to screen readers only at 10 s and 5 s left and at zero (not every second). |
| Save and Continue | The remaining time is saved with the game as an optional `countdownMs` (like `elapsedMs`; written with the periodic save and on pause/exit). Continue resumes the same country with the same time left. A save without it (or with a bad value) restarts the current country's full countdown. A revealed country needs no countdown. |
| Bests | **Separate bests.** The countdown joins the best key as a last segment only when on: `name|hard|europe|all|3|t20`. With it Off the key is unchanged, so existing bests stay valid. A timed game never competes with an untimed one. |
| Settings line | When on, `· 20 s per country` is added after the timer text: `Find the country · All 198 countries · 3 tries · timer on · 20 s per country`. Unchanged when Off. This flows into history, bests, the end screen and the debug row. |
| Reviews and practice | They inherit the game's countdown (a review copies the game's settings; practice uses the start card's). They never set a best, as now. |
| Start card | The Options section grows a row. It must still fit 1280 × 720 with Options open (M12's six tiles already add height: check both; shorten blurbs or tighten row spacing if needed). The saved-game summary names the countdown when on. |
| Debug | `window.__geogame.countdown()` → remaining ms for the current country, or `null` when off/not asking, so specs can assert without reading the DOM. |

## Deliverables
```
js/countdown.js             // NEW, pure: createCountdown({ now, total, remaining }) with start/pause/remaining/expired/running/total (a reset() was built too, later removed: the shell makes a new countdown per country)
js/settings.js              // CHANGED: COUNTDOWN_OPTIONS, countdown in DEFAULT_SETTINGS / normaliseSettings / describeSettings
js/stats.js                 // CHANGED: bestKey adds the t-segment when countdown > 0
js/modes/round.js           // CHANGED: round.timeout() (reveals as missed, reason 'timeout')
js/store.js                 // CHANGED: the game save carries optional countdownMs (validated, defaulting to a full countdown)
js/ui/game-panel.js         // CHANGED: Time per country row (OPTION_GROUPS), countdown bar + seconds (countdownView), time's-up message, summary text
js/main.js                  // CHANGED: countdown lifecycle with the timer's run/pause rule, expiry → round.timeout(), save/restore
js/debug.js                 // CHANGED: __geogame.countdown()
index.html, css/main.css, css/theme.css   // CHANGED: row, bar, red state
tests/countdown.test.mjs    // NEW
tests/settings.test.mjs, tests/stats.test.mjs, tests/round.test.mjs, tests/store.test.mjs, tests/game-panel.test.mjs, tests/debug-hook.test.mjs, tests/transfer.test.mjs   // CHANGED
e2e/countdown-option.spec.mjs, e2e/countdown.spec.mjs   // NEW (the option and save/continue checks live here rather than in start-card and save-continue specs)
README.md
```

## Steps
1. **Pure pieces.** `createCountdown` (like `createTimer`: injectable clock, `start`, `pause`, `remaining()`, `expired`, restorable from a remaining value; never negative; pausing twice or starting twice is harmless); `round.timeout()` (only in the asking phase → reveals as missed with `reason: 'timeout'` and returns `{ type: 'revealed', id, reason: 'timeout' }`; ignored in other phases; tries counted as above; the log/save shapes stay valid for `validateRoundData`); `bestKey` with the `t` segment; settings: `COUNTDOWN_OPTIONS`, defaults, `normaliseSettings` (bad values → 0), `describeSettings` text (the start-card row is `game-panel.js`'s `OPTION_GROUPS`, step 2). Tests: countdown with a fake clock (runs, pauses, resumes, expires exactly at zero, restore, no negatives); `timeout()` for find, name and pick-flag rounds, in revealed/complete phases and with tries already used; best keys with and without a countdown (old keys unchanged); settings normalisation and the line for each option; a prefs round trip.
2. **Start card option (not wired).** The **Time per country** row built from `COUNTDOWN_OPTIONS`, remembered with prefs, summary text, saved in each game's settings. Spec: the row exists in all six modes, defaults to Off, persists across a reload, shows in the saved game's summary; the card fits 1280 × 720 with Options open (`boundingBox`).
3. **Wiring.** `main.js` starts and pauses the countdown with the timer's run/pause rule, and gives each new question a fresh one (as built, `syncTimer` creates a new countdown rather than resetting it); expiry calls `round.timeout()` and the same reveal path as running out of tries; the panel's bar and seconds (stepping under reduced motion) and the time's-up message; `countdownMs` saved and restored (store validation: finite, 0 ≤ ms ≤ total, else full); `__geogame.countdown()`. Specs (`e2e/countdown.spec.mjs`, Europe, 10 countries, `?seed=42&debug`, Playwright's fake clock): Off shows no bar; with 10 s, the bar and seconds appear, a wrong answer doesn't reset it, and `countdown()` decreases as the clock advances; at zero the country is revealed red with `Time's up!` and counts as missed, then Next restarts a full countdown; answering correctly stops it; opening the pause menu freezes it and Resume continues from the same value; reload and Continue resume with the time left (and a save without `countdownMs` gets a full one); in Hard, text typed before expiry is not submitted; in Easy the buttons are disabled after the reveal; a review of a timed game is timed; the settings line and a best key carry the countdown (assert the Stats panel line) and an untimed game's best is untouched; the red state under 5 s.
4. **Docs.** README (Time per country: behaviour, save field, best-key rule), `first-steps.md` (M14 row to Done, M14 changes, game summary, file layout, remove Timed rounds from "Later"), `design/milestone-14-notes.md`.

## Acceptance checklist
- [x] `settings.countdown` normalises, is remembered, saved and shown in the settings line only when on (unit + spec)
- [x] The countdown runs per country, isn't reset by wrong answers, and freezes with pause, hidden tab and overlays (unit + spec)
- [x] Time's up reveals the country as missed in every mode, with the right message, and Next starts a fresh countdown (unit + spec)
- [x] Typed text, a filter in progress and late clicks never count after expiry (spec)
- [x] Save and Continue keep the remaining time; old saves still load (unit + spec)
- [x] Timed games have their own best keys; untimed keys and bests are unchanged (unit + spec)
- [x] Reviews and practice inherit the countdown and never set a best (spec)
- [x] The bar and seconds are readable, turn red in the last 5 s, step under reduced motion and don't spam screen readers (spec + look)
- [x] Every existing spec passes with the countdown Off; no `waitForTimeout`
- [x] `node --test` and `npm run e2e` pass
- [x] The Options section and the countdown bar look right at 1280 × 720 (look)

## Known quirks (accepted)
- The fly-to at the start of a question counts against the countdown (it doesn't wait for the camera).
- A time-out is a normal missed country: the end screen and stats don't distinguish it from running out of tries.
- Hard mode throws away a half-typed answer at expiry; that is the point of the pressure, but it can feel harsh.
- Fake-clock specs advance Playwright's clock, so they test the logic and the displayed values, not real-time smoothness.

## Out of scope (later)
A "timed out" count on the end screen, countdowns that shorten as you improve, per-mode default lengths, a penalty instead of a reveal, a global countdown for the whole game, sound cues.
