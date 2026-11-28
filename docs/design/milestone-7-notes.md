# Milestone 7: as-built notes

Companion to `design/milestone-7.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M7 changes" in `design/first-steps.md`.

## Commits (one brief step each)
| Step | Commit |
|---|---|
| 1 `round.js` core extracted from Find (Find tests unchanged) | `820ebc7` |
| 2 `names.js` | `a7d53e4` |
| 3 `nearby.js` | `214ed89` |
| 4 `name-country.js` | `2604b25` |
| 5 settings: `mode`, `level` | `2035f82` |
| 6 map: `setCountryTarget`, `--target`, bold ring, typing guard | `019fd6e` |
| 7 mode tiles, Difficulty row, Easy / Medium / Hard controls | `b1a6cfb` |
| 8 wiring in `main.js` | `79125b1` |
| 9 debug readout, CSS polish, README | `2c801fd` |

`node --test`: 181 passing (131 at the start of M7).

## Deviations from the brief
- **`Nigera` vs `Niger` / `Nigeria`.** Both are one edit away and both are allowed one edit, so the brief's rule gives "ambiguous" while its own test expects `NGA`. Ties on edit distance now go to the name the text is relatively closest to (edits ÷ length of the candidate). A tie that survives that is still ambiguous (a fake-data test covers both cases).
- **`countryDistanceKm`** samples vertices, finds the closest regions with unit-vector dot products and refines exactly around the 4 closest. The brief's full scan took 1.2 s for Russia. Checked against a brute-force reference on GBR–FRA, FJI–TON, GBR–ISL, ITA–TUN, JPN–KOR, CYP–TUR, MLT–ITA and USA–CUB: identical to 0.1 km. `nearestCountries(Russia, all, 6)` ≈ 20 ms. The test asserts under 150 ms and logs the real time.
- **`round.js` surface:** also exports `extendRound`, and the round has `correct()`, `miss()`, `isDone(id)` and an `onAdvance` option. (Later: a `hintFor` option, `newRoundData`, `reviewIds` and `isShaky` for M10's review round, `timeout()` for M14; since the refactor `correct()` returns `{ type: 'correct', id }` for every mode.)
- **Name panel is docked top right**, not top centre, and the camera frames the target in the map area to its left. (Since M15 it is a bottom sheet on narrow screens.)
- **Fixed start-card width**, because the card resized whenever the Difficulty description changed.
- **A wrong guess outside the region** flashes red (one CSS rule lets `data-state="wrong"` beat `data-outside`).
- **`isTypingTarget`** is exported from `input-mouse.js` and tested (in `microstates.test.mjs`); the existing guard there only covered `input`/`select`/`textarea`. `main.js` (fly-cancel keys) and `game-panel.js` (number keys) use it too.

## Acceptance checklist
Checked in the built-in browser on `localhost:8080` (`?seed=42&debug`) unless it says "unit tests". The paths noted below as not driven were checked in M8's step 0 pass (all passed) and have Playwright specs since M9.
- [x] Start card shows two mode tiles; the selected one sets the title, intro and Options summary; the Difficulty row and its description appear only for Name; the choices survive a reload. (Tiles and Difficulty were driven with the mouse; keyboard use relies on native radios and wasn't driven.)
- [x] Every level, Europe (and Western Africa for Easy): target filled and outlined, camera frames it with neighbours, countries outside the region are grey.
- [x] **Easy**, Western Africa, 10 countries: four nearby West African countries; keys 1 and 3 work; a wrong pick disables its button and flashes the country. Same seed + settings → same choices: unit tests (same first target was also seen across runs).
- [x] **Medium**: all 198 countries alphabetically; `ivory` shows only Côte d'Ivoire; Enter picks; a wrong pick shows `That's Poland, 1,434 km away`, is struck through, and the filter clears. Typing `-` and arrow keys leaves the map alone. (Up/Down and row clicks weren't driven in the browser; the empty state "No country matches" was.)
- [x] **Hard**: wrong country (`Poland`) costs a try and shows the km; `poland` again costs nothing ("You've tried Poland"); `Atlantis` costs nothing and the text stays; `Congo` asks "Which one?" with the text kept; `Gerogia` (typo) counts as Georgia. The `czech republic` / `CZECHIA` / `Chechia` cases and the `Poland` neighbour wording are covered by unit tests (`names.test.mjs`, `game-panel.test.mjs`) rather than typed in the browser.
- [x] Esc still pauses while a text box has focus.
- [x] Hint `Starts with G` appeared on the last try (Hard); none with 1 try: unit tests.
- [x] Microstate target ring (checked on Liechtenstein through the real `setCountryTarget`): opacity 1 and a 3 px outline at normal zoom and at an extreme zoom where a normal ring is at opacity 0 and `off`. Not judged by eye.
- [x] Skip: red, `It's Iceland`, answer controls locked, Next focused; Next flies to the next target. Correct: green, then straight to the next target.
- [x] Mid-game reload in an Easy game, with the Find tile selected on the card: Continue resumed Name/Easy with the same target, same four choices, the wrong one struck through and 2 tries left. (Not repeated after changing the difficulty on the card: the game's settings come from its save, so it's the same path.)
- [x] An old save and prefs with no `mode` continued as Find with no errors. A bad `mode` / `level` falling back to the defaults: unit tests (`settings.test.mjs`, `store.test.mjs`).
- [~] Find mode: a pre-M7 Find game continued fine and its settings line starts `Find the country · `. Clicking countries in Find wasn't exercised in the browser this time; the Find logic is covered by the unchanged `find-country` tests, and the only `main.js` change on that path is the `isName()` guard in the click handler. (Checked in M8's step 0 pass, and by `e2e/find.spec.mjs` since M9; the guard is now `isClickGame()`.)
- [x] End screen: `Name the country (hard) · Europe: 10 of 49 countries · 3 tries · timer on`, target cleared, missed list populated. (Clicking a missed-list entry to fly wasn't re-tested.)
- [x] `node --test` passes. No console errors in any run.

## Testing notes
- In the built-in browser, screenshots can lag a beat behind a click, so check state with a small `javascript_tool` read.
- The pause menu's Exit and End game confirm buttons revert after a few seconds (since the refactor `CONFIRM_MS`, 3 s, in `js/ui/confirm.js`): click twice in one batch.
- Typing into the Name text boxes with the tool appends to what is there; clear with a triple-click first.
