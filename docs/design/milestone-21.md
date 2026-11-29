# Milestone 21: Name the country in any order

Build brief for an LLM coding agent. Read `design/first-steps.md` (Game modes, File layout), `design/milestone-7.md` (Name the country), `design/milestone-18.md` (Match the flags: a player-chosen current) and `design/milestone-20.md` (topics, setup dock, play dock).

**Status: ✅ Done** (see `design/milestone-21-notes.md`).

## Goal
In **Name the country** the game picks each country in turn. Add an option where **you pick**: click any country still to do on the map, then name it at the chosen difficulty. You can clear the ones you know first and work down to the hard ones. In Easy and Medium the choices **narrow as you go**: countries you've already named (or that were revealed) drop out, so the last few get easier by elimination.

## Starting point
- `js/modes/name-country.js`: Easy (`nearbyChoices`), Medium (`pick` from `all`), Hard (`guessText` via `matchCountry`); also serves Name the capital (`answer`). Built on `round.js`, which has one round-chosen `current` (index order, `next()` after a reveal).
- `js/modes/flag-match.js`: its own small core with a **player-chosen current** (`selected`, per-country `misses`, resolved at once with no Next, `endEarly`, save/restore). This is the model to reuse; `round.js` never gained the `select()` that M18 planned.
- `js/settings.js`: `DEFAULT_SETTINGS`, `normaliseSettings`, `describeSettings`, `hasCountdown`, `TOPICS` (Countries: `find`, `name`). `js/stats.js` `bestKey` (optional segments `t20`, `fh`). `js/setup-rows.js` (the dock's rows and summaries).
- `js/ui/game-panel.js` (the play dock), `js/ui/setup-dock.js`, `js/main.js` (highlight, `fly`, `homeBox`, region greying), `js/map/labels.js` (`setGuessLabels`), `js/debug.js`.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site. Modes stay pure (no DOM).
- **No new save version.** The new key defaults when missing; older saves, prefs, bests and exports are unchanged.
- Name the country with the option **Off** behaves exactly as now, and so do the other six modes (their tests and specs pass untouched). Match the flags behaves exactly as before after any shared-core refactor.
- Touch targets ≥ 44 px, both themes, phone and landscape layouts (M15, M20).
- One numbered step = one commit, with unit tests and specs shipped alongside. Built-in browser only for a quick look at new visuals.

## Decisions
| Topic | Decision |
|---|---|
| Option | New settings key **`anyOrder`** (boolean, default **Off**). A setup-dock row **Order** for **Name the country only**: "Game picks" (Off) / "You pick" (On), with the line "Click any country, then name it". Saved with each game, remembered in prefs, exported and imported like the other settings. Not offered in Name the capital yet (see Out of scope). |
| Which countries | The game's countries are the usual pool: Region, then Countries (count) with the usual `?seed` shuffle. With a count below the region's size, **only the chosen countries are clickable**; the rest of the region is greyed out like countries outside it, so you can see what's left to do. |
| Choosing | No country is highlighted at the start and the camera frames the region; the prompt reads "Click a country to name it". **Click or tap** a country still to do to select it: it gets the Name highlight (yellow fill, blue outline). The camera **doesn't fly**. Clicking another country still to do switches the selection for free; that country keeps its own tries. Clicks on done, greyed or out-of-region countries, or the sea, do nothing. |
| Answering | Each level works as now, for the selected country: a correct answer turns it green and clears the selection; a wrong one costs **that country** a try, flashes the guessed country red with "That's Mali, 1,240 km away", and adds its M18 guess label (cleared when the selection changes or the country is resolved). Last-try hint as now (first letter). Out of tries: the country turns red and is **resolved at once** (no Next, no camera move), and the selection clears. |
| Narrowing | **Medium:** the list holds only the game's countries **still to do**, A–Z, with the filter box as now, so it shrinks as you go. The selected country's earlier wrong guesses stay greyed out. **Easy:** the answer plus up to 3 of its 6 nearest countries **still to do** (fewer when fewer are left, so the last country has one button). Choices are drawn when a country is selected and kept if you come back to it. **Hard:** unchanged (typed, matched against all countries). Typing a country that's already done says "Already named" and costs nothing, like the existing "Not a country I know". |
| Skip | **Skip** gives up the selected country (revealed red, counts as missed). It's disabled when nothing is selected. |
| End | The game ends when every country is found or revealed. **End game and see results** (pause menu) counts the rest as not reached, as now. |
| Countdown | No countdown in any-order games (as in Match the flags): the Time per country row is hidden and `countdown` is ignored. `hasCountdown` takes the settings, not just the mode. The Timer works as usual. |
| Logic | Factor Match the flags' player-chosen core out of `flag-match.js` into **`js/modes/pick-round.js`** (selected id, per-country misses, log in resolve order, `endEarly`, save/restore and validation). `flag-match.js` keeps its tray on top. `name-country.js` gains an `anyOrder` path on `pick-round.js`: `select(id)`, and `pick` / `guessText` answer for the selected country. Saves hold `{ order, log, misses, selected, tried, choices }`, where `tried` and `choices` are per country. |
| Bests | Any-order games have **their own bests**: `bestKey` adds an `ao` segment when on (after any `t…` or `fh`), so existing keys are unchanged. The settings line adds `any order`: `Name the country (medium) · Europe: all 46 countries · 3 tries · timer on · any order`. |
| Review, practice, stats | A review or practice game copies the setting, like the level. The per-country record, Most missed, history and end screen work through the existing paths (the end screen lists countries in the order they were resolved). |
| Debug | `__geogame.target()` returns the selected country (or `null`); `__geogame.select(id)` selects one, for specs. |

## Deliverables
```
js/modes/pick-round.js              // NEW, pure: the player-chosen round core (from flag-match.js)
js/modes/flag-match.js              // CHANGED: uses pick-round.js, same behaviour
js/modes/name-country.js            // CHANGED: anyOrder path (select, narrowed choices, "already named")
js/settings.js, js/stats.js, js/setup-rows.js   // CHANGED: anyOrder key, Order row, hasCountdown(settings), 'ao' segment, settings line
js/ui/game-panel.js, js/ui/setup-dock.js, js/main.js, js/debug.js   // CHANGED: no-selection prompt, select on click, no fly, greying, Skip state
css/ui.css                          // CHANGED only if the empty prompt needs it
tests/pick-round.test.mjs           // NEW; plus flag-match, name-country, settings, stats, setup-rows tests
e2e/name-any-order.spec.mjs, e2e/touch-name-any-order.spec.mjs   // NEW
docs/gameplay.md, docs/design/first-steps.md, docs/design/milestone-21-notes.md
```

## Steps
1. **Shared core.** Move the player-chosen core from `flag-match.js` into `pick-round.js`. `tests/pick-round.test.mjs` covers select, per-country tries, reveal, Skip, endEarly and save/restore; `flag-match` tests and specs pass unchanged.
2. **Setting.** `anyOrder` in `DEFAULT_SETTINGS` / `normaliseSettings`, the Order row (Name the country only), `hasCountdown(settings)`, the `ao` best-key segment and the settings line. Unit tests: normalising, rows per mode, best keys with and without (old keys unchanged), the line.
3. **Logic.** The any-order path in `name-country.js`. Unit tests: nothing selected at the start; select and switch keep each country's tries and wrong guesses; Medium's list and Easy's choices shrink as countries are done; Easy keeps a country's choices when you come back to it; Hard "Already named" is free; reveal resolves at once; Skip needs a selection; same seed gives the same game; save and restore mid-country; the Off path is untouched.
4. **Play.** Wiring in the play dock and `main.js`: prompt, select on click or tap, no fly, greying outside the game's countries, guess labels per selection, Skip state, end screen, debug hooks. Specs `e2e/name-any-order.spec.mjs` (Europe, 10 countries, `?seed=42&debug`, each level): select and answer; switching keeps tries; the Medium list shrinks; Easy last country; Hard "Already named"; out of tries reveals with no Next; Continue after a reload keeps the selection and tries; the best is kept apart from the in-order best; review of a missed country. `e2e/touch-name-any-order.spec.mjs`: tap to select and answer on the phone layout.
5. **Docs.** `gameplay.md` (Name the country, Settings), `first-steps.md` (M21 row, changes, file layout), `design/milestone-21-notes.md`.

## Acceptance checklist
- [ ] Order row shows for Name the country only; Off by default; remembered, saved and exported (unit + spec)
- [ ] Click or tap selects any country still to do; switching is free and keeps each country's tries (unit + spec)
- [ ] Medium list and Easy choices narrow to countries still to do; Hard says "Already named" for free (unit + spec)
- [ ] Out of tries and Skip resolve at once with no Next; the game ends when all are done (unit + spec)
- [ ] No countdown in any-order games; separate bests; settings line says "any order" (unit + spec)
- [ ] Save and Continue, review, practice and stats work (unit + spec)
- [ ] Name the country with the option Off, Match the flags and the other modes behave exactly as before (existing tests and specs unchanged)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass
- [ ] Empty prompt and the selected highlight look right at 1280 × 720 and on a phone, both themes (look)

## Known quirks (accepted)
- Narrowing makes the end of a game easier: in Easy the last country has one button, and in Medium the last few are a short list. That's the point of the option, and it's why it has its own bests.
- Medium's list shows which countries are in the game, so a count below the region's size is no longer hidden (they're greyed on the map anyway).

## Out of scope (later)
Any order for Name the capital (the same path in `name-country.js` would carry it) and Pick the flag; a "done" counter per subregion; keyboard selection of countries on the map.
