# Milestone 18: Name and flag extras

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design (the "Name the country extras" and "Flag extras" items in Later), `design/milestone-7.md` (Name the country) and `design/milestone-8.md` (flags).

**Status: 📝 Planned (brief written, questions settled).**

## Goal
Three extras:
- **Name the country, guessed names:** after a wrong guess, the guessed country's name appears on the map and stays until the next question. There are also more alternative names for typed answers.
- **Match the flags:** a seventh mode. A tray of the region's flags; drag a flag (or tap it, then tap the map) onto its country.
- **Flag hint in Find:** an opt-in option that shows the target's flag beside its name in Find the country, with its own bests.

## Starting point
- `js/settings.js`: `DEFAULT_SETTINGS = { mode, level, maxTries, timer, count, region, showFlags, showNames, countdown }`; `MODE_OPTIONS` (6 modes), `LEVEL_MODES`, `FLAG_MODES`, `CAPITAL_MODES`, `LABEL_MODES`, `describeSettings`. `bestKey` in `js/stats.js` adds a segment only when `countdown` is set, so older bests keep their keys.
- `js/names.js`: `ALT_NAMES` (about 28 entries), `AMBIGUOUS`, `matchCountry`, `filterCountries`. `js/modes/name-country.js` also serves Name the capital.
- `js/map/labels.js`: `layoutLabels` (pure, biggest wins an overlap), `renderLabels`, `updateLabels`, `setLabelsActive`, `setLabelsOutside`.
- `js/modes/round.js`: the shared round core with one `current` country at a time; `find-country.js` (also Name the flag and Find the capital) and `flag-pick.js` sit on it.
- Start card: six tiles in a 2 × 3 grid; M15 layouts for phone portrait and landscape and for tablets. Input: `input-mouse.js`, `input-touch.js`, `gesture.js`, `click-suppressor.js`.
- `js/ui/flag-img.js` builds and preloads flag images.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site. Modes stay pure (no DOM).
- **No new save version.** New settings keys default when missing; older saves and bests are unchanged.
- Existing modes behave exactly as before unless this brief says otherwise. One numbered step = one commit, with tests and specs.

## Decisions
| Topic | Decision |
|---|---|
| Guessed names | In **Name the country and Name the capital** (both run on `name-country.js`), each wrongly guessed country gets a name label on the map, at the same constant size as M8's labels. All of a question's guesses stay until Next or the next question, then clear. These labels **always show** (they win over the Country names overlay and aren't culled by `layoutLabels`). A label for a country outside the region still shows, as the wrong flash does. |
| Alt names | Widen `ALT_NAMES` with common English short forms, abbreviations and former names: UK, Great Britain, USA, US, America, UAE, DRC, DR Congo, CAR, Burma, Swaziland, Cape Verde, East Timor, Holland, Ivory Coast, Czech Republic, Macedonia, Vatican, Holy See and similar. **No endonyms** (no Deutschland, Nippon). The rules stay as tests, not lists: no alt name equals another country's name or alt name unless it's in `AMBIGUOUS`. |
| Match the flags: mode | `settings.mode` gains `'flag-match'` (**Match the flags**, "Drag each flag onto its country"). It's the seventh tile, after Pick the flag. Old saves and prefs are unaffected. |
| Start card | **Seven tiles in a 2 × 4 grid**, with the last tile centred. Must fit 1280 × 720 with Options open and the M15 phone and landscape layouts; shorten the blurbs if not. |
| Match the flags: play | A **tray** shows up to 8 unresolved flags (6 on a phone) from the game's shuffled pool, refilled as flags are resolved. **Drag** a flag onto a country, or **tap or click** a flag to select it and then tap or click a country; both work on desktop and touch. A **correct** drop turns the country green and removes the flag. A **wrong** drop on a clickable country costs that flag one try, flashes the country red and shows "X km out". Drops on the ocean, on already-coloured countries or outside the region are free, and the flag returns to the tray. When a flag runs out of tries it's revealed: red, the camera flies there, it counts as missed. **Skip** works on the selected flag (or the first one if none is selected). Each flag keeps its own tries; the subregion hint shows for the selected flag on its last try. |
| Match the flags: options | Region, Countries (count), Tries and Timer apply. **Country names on map** applies (it joins `LABEL_MODES`, default On, like the other flag modes; Off is the real geography test). No difficulty levels, no Flags beside answers (always shown), and **no countdown**: its row is hidden and `countdown` is ignored for this mode. |
| Match the flags: logic | `js/modes/flag-match.js`, built on `round.js`, which gains an option for **a player-chosen current**: `select(id)` makes any tray id current, and `click(id, lonLat)` answers for the current one. The tray is the first N unresolved ids in round order, so the same seed gives the same tray. Saves hold the round as usual plus the selected id. |
| Drag | Pointer Events. A drag ghost (the flag image) follows the pointer; the drop target is the `[data-id]` under the pointer (`elementFromPoint`, with microstate circles counting). The map doesn't pan while a flag is being dragged; a drag of under 4 px counts as a tap (select). Esc or a drop off the map cancels. Keyboard: arrows move through the tray, Enter selects, then click the map. |
| End screen, stats | Missed and shaky lists show flag + name as in the flag modes. Bests, review, practice, history and Most missed work through the existing paths, with best-key level `-`. |
| Flag hint in Find | A new key, `flagHint` (default **Off**), shown as an Options row **for Find the country only**. When On, the target's flag sits beside its name in the prompt from the start. It's saved with each game and remembered in prefs. **Separate bests:** `bestKey` adds a segment only when it's on (like `countdown`), so existing bests keep their keys. The settings line adds "flag hint". |
| Debug | `__geogame.tray()` returns the tray ids in Match the flags; `target()` returns the selected flag's country. |

## Deliverables
```
js/names.js                         // CHANGED: more ALT_NAMES
js/map/labels.js                    // CHANGED: guess labels (setGuessLabels(svg, ids))
js/modes/round.js                   // CHANGED: player-chosen current (select)
js/modes/flag-match.js              // NEW, pure
js/ui/flag-tray.js                  // NEW: tray, drag ghost, select, keyboard
js/settings.js, js/stats.js         // CHANGED: flag-match mode, flagHint, LABEL_MODES, bestKey segment
js/ui/game-panel.js, js/ui/end-panel.js, js/ui/stats-panel.js   // CHANGED
js/main.js, js/debug.js, index.html, css/main.css   // CHANGED: 7 tiles, tray, prompt flag, guess labels
tests/flag-match.test.mjs, tests/flag-tray.test.mjs   // NEW; plus names, labels, round, settings, stats, game-panel tests
e2e/flag-match.spec.mjs, e2e/touch-flag-match.spec.mjs, e2e/flag-hint.spec.mjs   // NEW; plus name, capital-name and start-card additions
README.md
```

## Steps
1. **More alternative names.** Extend `ALT_NAMES`; rule-based tests (no collisions outside `AMBIGUOUS`, every id valid). Hard and Medium spec additions: `UK`, `Burma` and `Ivory Coast` are accepted.
2. **Guessed names on the map.** `setGuessLabels` in `labels.js` and wiring in Name the country and Name the capital. Unit tests (always shown, not culled, cleared by `null`). Specs: two wrong guesses show two labels; Next clears them; a label outside the region shows.
3. **Flag hint in Find.** Settings key, Options row (Find the country only), prompt flag, `bestKey` segment, settings line, save and Continue. Unit tests for normalising, rows, the best key and the settings line. Spec: Off by default; On shows the target's flag before any answer; the hinted best is kept apart from the unhinted one.
4. **Round core and Match the flags logic.** `select` in `round.js` (existing modes unchanged; their tests pass untouched), `flag-match.js` with unit tests: same seed gives the same tray; refills; per-flag tries; free drops; reveal on the last try; Skip; save and restore with the selection.
5. **Tray UI and input.** `flag-tray.js`: render, drag ghost, drop resolution, tap-to-select, keyboard, no map pan while dragging. Unit tests on the pure parts (drop resolution, tap or drag threshold) on the stand-in DOM.
6. **Wiring.** The seventh tile and its Options rows, `MODES['flag-match']`, labels, status line, end screen, stats, review and practice. Specs `e2e/flag-match.spec.mjs` (Europe, 10 countries, `?seed=42&debug`): drag the right flag scores; select-then-click scores; a wrong drop costs a try with km out; an ocean drop is free; out of tries reveals; Skip; Continue after a reload keeps the tray and the selection; review of a missed flag; the end screen. `e2e/touch-flag-match.spec.mjs`: tap to select, then tap the country; the tray fits the phone layout. Start-card spec: seven tiles fit 1280 × 720 with Options open, and the phone layout.
7. **Docs.** README (modes, options), `first-steps.md` (M18 row, game summary, modes table, file layout, remove these items from Later), `design/milestone-18-notes.md`.

## Acceptance checklist
- [ ] New alt names are accepted; no collisions (unit + spec)
- [ ] Guessed countries are named on the map until the next question in Name the country and Name the capital (unit + spec)
- [ ] Flag hint: Off by default, Find the country only, separate bests, saved and continued (unit + spec)
- [ ] Match the flags plays to the end by drag and by select-then-click, on desktop and touch (spec)
- [ ] Per-flag tries, free drops, reveal, Skip and hint work (unit + spec)
- [ ] Save and Continue, review, practice, bests and stats work for Match the flags (unit + spec)
- [ ] Seven tiles fit 1280 × 720 with Options open and the phone layouts (spec)
- [ ] The other six modes behave exactly as before (existing specs unchanged apart from the start-card tile count)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass
- [ ] Tray, ghost and guess labels look right at 1280 × 720 and on a phone (look)

## Known quirks (accepted)
- With Country names on map On (the default), Match the flags is a flag-recognition exercise; turn it Off for the geography test.
- Guessed-name labels can overlap the target's neighbourhood at low zoom; they always show, by design.
- `round.js` has two styles of "current" from here on: chosen by the round (all other modes) or by the player (Match the flags).

## Out of scope (later)
Tuning `SIMILAR_GROUPS` from play data, shorter labels for long country names, a countdown for Match the flags, a flag hint in Find the capital or Name the flag, difficulty levels for the tray (size or lookalike batches), endonyms.
