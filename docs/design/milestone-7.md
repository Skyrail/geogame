# Milestone 7: Name the Country

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-6.md` (plus "M6 changes" in `first-steps.md`) for what exists.

**Status: ✅ Done** (as-built notes: `design/milestone-7-notes.md`; deviations are also under "M7 changes" in `first-steps.md`).

## Goal
A second game mode. The map **highlights a country** and the player **names it**, at one of three **difficulty** levels:
- **Easy:** pick from 4 names (the answer plus 3 nearby countries).
- **Medium:** pick from a list of **all countries** (with a filter box to narrow it).
- **Hard:** type the name freely, with no suggestions.

A wrong guess flashes the guessed country red with how far away it is, just as a wrong click does in Find the country. The player picks the mode with **two tiles on the start card**. Region, countries, tries and timer work in both modes. There is still one saved game at a time, and it records its mode.

## Starting point (end of M6, `42108fa`)
- `js/modes/find-country.js`: `createFindCountry(countries, { rng, limit, maxTries, hints, distanceFn })`, `restoreFindCountry(countries, data, opts)`. The tries, log, reveal, skip, next, endEarly and toJSON logic is all inside one `buildGame`.
- `js/settings.js`: `DEFAULT_SETTINGS = { maxTries: 3, timer: true, count: null, region: null }`, `normaliseSettings`, `describeSettings(settings, poolSize, totalCountries)`.
- `js/store.js`: one game save (`geogame.v1.game`, `{ v: 1, savedAt, seed, settings, elapsedMs, game }`) and prefs (`geogame.v1.prefs`). Both normalise `settings`.
- `js/map/render.js`: `setCountryState` (`hover|correct|wrong|missed`), `setCountryHighlight`, `setOutsideRegion`, `countryBox`. Microstate rings fade out with zoom.
- `js/geo/distance.js`: `distanceToBorderKm(lonLat, polygons)`, `haversineKm`, `pointInCountry`.
- `js/main.js`: one hard-wired Find game (`newGame`, `continueGame`, `showStartCard`, `applyRegion`, `homeView`, `flyToDefaultView`, `countryclick` handler).
- `js/map/input-mouse.js` and `main.js` listen for `+ = - 0` and the arrow keys on `window`. **Typing "Guinea-Bissau" in a text box would zoom out.**
- **Data:** every country has `altNames: []`, and **all 198 lists are empty**. Display names are modern short forms (`Czechia`, `Eswatini`, `Cabo Verde`, `Myanmar`, `Côte d'Ivoire`, `Timor-Leste`, `Turkey`). Three names are prefixes of others: `Niger`/`Nigeria`, `Guinea`/`Guinea-Bissau`/`Equatorial Guinea`, `Dominica`/`Dominican Republic`.
- Tests: `node --test` (131 passing).

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code.
- Node built-ins only for tools and tests.
- Static site. Desktop first, Pointer Events throughout.
- One numbered step below = one commit.

## Decisions
| Topic | Decision |
|---|---|
| Scope | One new mode, Name the country, with three difficulty levels. Flags, capitals, review round, bests and the countdown stay in "Later" |
| Mode picker | Two tiles at the top of the start card: **Find the country** ("Click the country you're asked for") and **Name the country** ("Name the highlighted country"). They form a radio group. The choice is remembered with the other options and applies to Play / New game (since M8 four tiles in a 2 × 2 grid, since M12 six in a 2 × 3 grid) |
| Shape | `settings = { mode, level, maxTries, timer, count, region }`, with `mode: 'find' \| 'name'` (default `'find'`) and `level: 'easy' \| 'medium' \| 'hard'` (default `'medium'`). `level` is ignored in Find games |
| Options | Region, Countries, Tries and Timer apply to both modes. A new **Difficulty** row (`[Easy] [Medium] [Hard]`) shows only when Name is selected, with a one-line description under it that follows the choice ("Pick from 4 nearby countries" / "Pick from a list of all countries" / "Type the name, no suggestions") |
| Target on the map | While a country is being asked, it's filled with a new `--target` colour and gets the thick `--highlight` outline. The camera **flies to it**, framed with its neighbours (`fitBox` with a larger pad and a lower `maxZoom`; since M15 `fitClear`, which keeps the target clear of the side panel or bottom sheet). A microstate's ring is **always shown, bold**, whatever the zoom. Pan and zoom stay free. Map clicks do nothing in a Name game |
| Easy | Four buttons (keys **1–4**): the answer plus 3 **nearby** countries, picked at random from the 6 closest playable countries (in the region's pool, found or not). The order is shuffled. A wrong pick is disabled. With a pool under 4, fewer buttons |
| Medium | A filter box above a scrolling list of **all 198 countries**, in alphabetical order (not just the region's, so the list doesn't give the region away). Typing narrows the list to names that **contain** the text (accent- and case-insensitive; alt names match too, so "ivory" finds Côte d'Ivoire). Up/Down move through the list; Enter or a click picks. With no filter text the whole list shows. A wrong pick is struck through and disabled. The filter clears after each pick |
| Hard | Text box + **Guess** button (Enter submits), no suggestions. Case, accents, punctuation, `&`/`and`, `St`/`Saint` and a leading "The" are ignored. Display names and alt names both match |
| Hard: typos | Damerau–Levenshtein. Allowed edits: 0 for names under 5 letters, 1 for 5–9, 2 for 10+ (measured on the candidate name). Accepted only when **one** country is the closest. An exact match of any country's name always means that country (`Niger` is Niger, never a typo of Nigeria) |
| Hard: unknown / ambiguous | Text that matches no country: "Not a country I know", **no try used**, and the text stays so it can be fixed. A typo tie, or a name in `AMBIGUOUS` (`Congo`, `Korea`): "Which one? Republic of the Congo or Democratic Republic of the Congo", no try used. (Easy and Medium can't produce these.) |
| Wrong guess | At every level, costs a try. The guessed country flashes red (`flash(id)`, as in Find) and the message says `That's Mali, 1,240 km away` (border to border). Neighbours (0 km): `That's Mali, a neighbour`. In Hard, guessing the **same wrong country again this round costs nothing** ("You've tried Mali"); in Easy and Medium a wrong pick is disabled so it can't be repeated. A country outside the region still counts as a real country and flashes (the grey keeps it readable) |
| Hint | On the last try (never with 1 try): **"Starts with M"**. The subregion hint is useless here, because the camera already shows the region |
| Reveal / correct | Correct: green, `✓ Mali`, then fly to the next target. Out of tries or Skip: red, `It's Mali`, then **Next**. Same as Find |
| Saves | One save at a time, as now. `settings.mode` says which mode it is. A save without `mode` (M6 and older) is Find. Continue resumes in the saved mode, whatever tile is selected. No new save version |
| Status / end | Same status line and end panel. The settings line gains the mode first, and the difficulty for Name: `Name the country (medium) · Europe: all 49 countries · 3 tries · timer on`. Find keeps today's line with `Find the country · ` in front |
| Alt names | A new table, `ALT_NAMES` in `js/names.js` (id → names). `data/countries.json` isn't rebuilt. Like `REGIONS`, it's meant to be tweaked, and the tests check rules instead of fixed lists |

## Deliverables
```
js/modes/round.js          // NEW: shared tries/log/reveal/skip/next/endEarly/toJSON core (pure)
js/modes/find-country.js   // CHANGED: built on round.js, no behaviour change
js/modes/name-country.js   // NEW: Name the country, 3 levels (pure)
js/names.js                // NEW: ALT_NAMES, AMBIGUOUS, normaliseName, matchCountry, filterCountries (pure)
js/geo/nearby.js           // NEW: countryDistanceKm, nearestCountries (pure)
js/settings.js             // CHANGED: mode, level
js/map/render.js           // CHANGED: setCountryTarget(), bold microstate ring
js/map/input-mouse.js      // CHANGED: ignore map keys while typing
js/ui/game-panel.js        // CHANGED: mode tiles, Difficulty row, choice buttons, country list, text box
js/main.js                 // CHANGED: mode dispatch, camera, saves, Continue
js/debug.js                // CHANGED: mode in the settings row; current choices
index.html, css/main.css, css/theme.css   // CHANGED: tiles, answer markup, --target
tests/round.test.mjs, tests/names.test.mjs, tests/nearby.test.mjs, tests/name-country.test.mjs   // NEW
tests/find-country.test.mjs, tests/settings.test.mjs, tests/store.test.mjs, tests/game-panel.test.mjs   // CHANGED
README.md                  // CHANGED
```

## 1. Shared round core (`js/modes/round.js`, pure, no behaviour change)
- Move the parts of `buildGame` that don't depend on how an answer is given into `createRound(order, init, { maxTries })` (as built it also takes `onAdvance`, and later `hintFor` for each mode's last-try hint): `index`, `misses`, `phase`, `log`, `done`, `stats`, `results`, `triesLeft`, `reveal`, `advance`, `skip`, `next`, `endEarly`, `toJSON`. Also move the shared part of the restore checks into `validateRoundData(countries, data, maxTries)`.
- `find-country.js` keeps its exports and signatures, and adds `click()` and the subregion `hint` on top of the core.
- All existing `find-country` tests pass **unchanged**. Add `tests/round.test.mjs` for the core on its own (tiny fake countries).

## 2. Names, matching and filtering (`js/names.js`, pure)
```js
export const ALT_NAMES = { CIV: ['Ivory Coast'], CZE: ['Czech Republic'], /* … */ };
export const AMBIGUOUS = { congo: ['COG', 'COD'], korea: ['KOR', 'PRK'] };  // normalised text → ids
normaliseName(str)                         // 'São Tomé & Príncipe' → 'sao tome and principe'
allowedEdits(name)                         // 0 / 1 / 2 by length
matchCountry(text, countries, table?)      // Hard → { type: 'match', id } | { type: 'ambiguous', ids } | { type: 'unknown' }
filterCountries(text, countries, table?)   // Medium → countries whose name or an alt name contains the text, alphabetical by display name
```
- **Starter `ALT_NAMES`** (check each against the display name in the data; add more freely): Ivory Coast (CIV); Czech Republic (CZE); DR Congo, DRC, Congo-Kinshasa (COD); Congo-Brazzaville, Congo Republic (COG); UK, Great Britain, Britain (GBR); USA, US, United States of America, America (USA); Holy See, Vatican (VAT); Swaziland (SWZ); East Timor (TLS); Macedonia (MKD); Burma (MMR); Cape Verde (CPV); Türkiye (TUR); Holland (NLD); UAE (ARE); Republic of Korea (KOR); DPRK (PRK); Russian Federation (RUS); CAR (CAF); Bosnia (BIH); Federated States of Micronesia (FSM); State of Palestine (PSX). "The Bahamas" and "The Gambia" need no entries, because a leading "The" is ignored. The table uses the ids in the data (`PSX`, `SDS`, `KOS`, `SAH`), not ISO codes.
- `normaliseName`: NFD and strip combining marks, lower case, `&` → `and`, `st`/`st.` → `saint` as a word, drop a leading `the `, turn every non-letter run into one space, trim.
- `matchCountry` order: (1) an exact normalised hit on a display name or alt name → that id; (2) a hit in `AMBIGUOUS` → ambiguous; (3) typo search over all names and alt names. Keep candidates within `allowedEdits(candidate)`, take the smallest distance, and return a match if one country holds it, ambiguous if several do, unknown if none.
- `filterCountries`: empty or blank text → all countries. Otherwise substring match on the normalised display name and alt names. The list always shows **display names** (an alt-name hit shows the country's display name). Sort with `localeCompare(…, 'en')`.
- Matching and the Medium list run over **all 198 countries** (not just the region's pool).
- Tests, rule-based where possible:
  - every `ALT_NAMES` key is a country id; no alt name normalises to another country's name or alt name; no `AMBIGUOUS` key equals a name or alt name; every `AMBIGUOUS` id exists;
  - every display name and alt name matches its own country exactly; every display name with 1 typo (a deletion, a swap) of a 5+ letter name still matches its country, **unless** that makes it closer to another country (checked by the rule, not by a list);
  - `Niger` → NER, `Nigera` → NGA, `guinea bissau` → GNB, `Dominica` → DMA, `cote divoire` → CIV, `the gambia` → GMB, `St Lucia` → LCA, `sao tome & principe` → STP;
  - `congo` and `korea` → ambiguous with both ids; `atlantis`, `''`, `   ` → unknown; `Chad` with 1 typo (`Chaf`) → unknown (under 5 letters);
  - `filterCountries('')` → all 198, alphabetical; `'guinea'` → the 4 Guineas (incl. Papua New Guinea); `'ivory'` → Côte d'Ivoire; `'cote'` → Côte d'Ivoire; `'zzz'` → none;
  - a tiny fake table proves the logic doesn't depend on the real data.

## 3. Country distances (`js/geo/nearby.js`, pure)
```js
countryDistanceKm(a, b)                    // border to border, 0 if they touch or overlap
nearestCountries(target, pool, n)          // → the n closest others in pool, nearest first
```
- `countryDistanceKm`: the smallest `distanceToBorderKm` from either country's vertices to the other's polygons. Skip the ±180° split edges, as `distance.js` does (since the refactor both use `isSplitEdge` from `distance.js`). As built it samples vertices and refines around the closest regions; see the notes. Treat it as 0 when the result is under ~5 km (simplified borders don't quite meet).
- `nearestCountries`: rank by a cheap bounding-box gap first, then compute the exact distance for the closest ~15 only. Ties are broken by id, so the result is deterministic.
- Tests: France–Spain and Mali–Niger are 0; UK–France is small but non-zero; Fiji–Tonga works across the antimeridian; `nearestCountries(Mali, all, 6)` includes all its neighbours that are in the top 6; Russia against all 198 runs in **under 50 ms** in Node (log the time, assert loosely).

## 4. Name mode logic (`js/modes/name-country.js`, pure)
```js
createNameCountry(countries, { rng, limit, maxTries, level: 'easy'|'medium'|'hard', all, nearestFn })   // later also only (M10 review rounds), answer (M12 Name the capital)
restoreNameCountry(countries, data, { maxTries, level, all, rng, nearestFn })
// game shape = round core plus:
game.pick(id)          // Easy / Medium → { type: 'correct'|'wrong'|'ignored', id, km?, triesLeft, hint, revealed?, targetId? }
                       // (as built: correct is { type, id } from round.correct(), ignored is just { type })
game.guessText(str)    // Hard → { type: 'correct'|'wrong'|'repeat'|'unknown'|'ambiguous', id?, ids?, km?, triesLeft, hint, revealed?, targetId? }
game.choices           // Easy: the current options [{ id, name }] in display order; null otherwise
game.tried             // ids guessed wrongly for the current country
game.hint              // 'Starts with M' on the last try, else null
```
- `countries` is the pool (as in Find). `all` is every country: Hard matches against it and Medium picks from it.
- `pick(id)`: Easy accepts only ids in `choices`, Medium any id in `all`. An id already in `tried` (or the wrong level) → `ignored`. `guessText` only works in Hard.
- A wrong guess: `misses++`, then `km = countryDistanceKm(guessed, target)`, and add the guess to `tried`. In Hard, a guess already in `tried` returns `repeat` with no try used; `unknown`/`ambiguous` don't change any state.
- Easy choices are made when a country comes up: `nearestFn(target, pool, 6)`, then 3 picked at random with `rng`, plus the target, shuffled with `rng`. Same seed + same settings → same choices.
- `toJSON()` adds `tried` (ids) and, in Easy, `choices` (ids, in order). Restore checks `tried.length === misses`, every `tried` id is a real country and not the target, and `choices` holds the target and is unique and from `all` (otherwise it makes new choices).
- Tests: a full game at each level plays to `complete`; wrong / repeat / unknown / ambiguous / ignored each have the right effect on tries; Easy rejects an id not in `choices`, Medium accepts any real country; the hint shows on the last try and never with 1 try; choices hold the target plus 3 from the 6 nearest, come out the same for the same seed, and come back after a toJSON/restore round trip; a `limit: 10` game has 10; endEarly and skip behave as in Find.

## 5. Settings (`settings.js`, `store.js` unchanged)
```js
export const DEFAULT_SETTINGS = { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: null };
export const MODE_OPTIONS = ['find', 'name'];
export const LEVEL_OPTIONS = ['easy', 'medium', 'hard'];
export const MODE_LABELS = { find: 'Find the country', name: 'Name the country' };
export const LEVEL_LABELS = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };
export const LEVEL_DESCRIPTIONS = { easy: 'Pick from 4 nearby countries', medium: 'Pick from a list of all countries', hard: 'Type the name, no suggestions' };
```
- Later milestones add more modes and keys: M8 `flag-name`, `flag-pick`, `showFlags` and per-mode `LEVEL_DESCRIPTIONS[mode][level]`; after M10 `showNames`; M12 the capital modes; M14 `countdown`.
- `normaliseSettings` keeps `mode` and `level` only if valid (else the defaults). A missing `mode` (old save or prefs) → `'find'`.
- `describeSettings` puts the mode in front, with the level in brackets for Name games (see Decisions).
- Tests: defaults; bad `mode`/`level` values → defaults; an M6 settings object → `find` with everything else kept; every `describeSettings` form; existing tests updated only for the new mode prefix. `store.test.mjs`: prefs round-trip with `mode` and `level`.

## 6. Map: target, microstates, keys (`render.js`, `input-mouse.js`, CSS)
```js
setCountryTarget(svg, id | null)   // data-target on paths and microstate circles, in every world copy
```
- CSS: `#map .countries path[data-target] { fill: var(--target); }`, and a thick `--highlight` stroke drawn on top, like `data-highlight` (move the element to the end of its group). `data-state` (green/red) wins over the target fill once answered.
- Microstate circles with `data-target`: the ring is fully visible and bold at every zoom, and isn't hidden by the fade or the `off` class.
- Add `--target` to `css/theme.css` with the other country-state colours (a warm yellow, clearly different from `--land-hover`, `--correct`, `--missed` and `--outside`).
- **Typing guard:** the map key handlers in `input-mouse.js` and the fly-cancel keys in `main.js` do nothing when `e.target` is an `input`, `textarea`, `select` or contentEditable element. This covers both the Medium filter box and the Hard text box. (Esc still pauses: the text boxes shouldn't swallow it.)
- Test `setCountryTarget` on a stand-in SVG (as `setOutsideRegion` is in `microstates.test.mjs`).
- Not wired until step 8.

## 7. Start card and game panel (`game-panel.js`, markup, CSS)
```
┌──────────────────────┐ ┌──────────────────────┐
│ ◉ Find the country   │ │ ○ Name the country   │
│ Click the country    │ │ Name the highlighted │
│ you're asked for     │ │ country              │
└──────────────────────┘ └──────────────────────┘
▾ Options: Name the country (medium) · Europe: all 49 countries · 3 tries · timer on
  Region      [Europe (49)            ▾]
  Difficulty  [Easy] [Medium] [Hard]         ← Name only
              Pick from a list of all countries
  Countries   [All] [50] [20] [10]
  Tries       [1] [2] [3] [4] [5]
  Timer       [On] [Off]
[Play]
```
- **Tiles:** radio inputs styled as cards (`fieldset` + `legend` "Game", which can be visually hidden), with arrow keys between them. Built in JS from `MODE_OPTIONS` / `MODE_LABELS`. Changing the tile updates the card title, the intro line, the summary and the Difficulty row's visibility, and calls `onSettingsChange`.
- **Difficulty row:** a segmented control like the other rows, built from `LEVEL_OPTIONS` / `LEVEL_LABELS`, with the `LEVEL_DESCRIPTIONS` line under it.
- `introText(mode, maxTries)`: Find → today's text; Name → "Name each highlighted country. 3 tries each." Update its tests.
- **Saved game:** the "Game in progress" line names the saved mode: `Game in progress (Name the country): 12 / 49 found · 1 missed · 3:10`. The tiles and Options still apply to **New game** only.
- **Game panel, Name mode:** the label reads `Name:` and there's no prompt text (the map shows the target). Skip as before.
  - **Easy:** 4 buttons in a 2 × 2 grid, numbered 1–4 (keys 1–4 pick, except while focus is in a text field); a wrong one becomes disabled.
  - **Medium:** a labelled filter input plus a `role="listbox"` list (about 8 rows visible, scrolling) of `filterCountries` results. The first row is active by default; Up/Down move the active row (`aria-activedescendant`), Enter or a click picks it. Tried countries stay in the list, struck through and disabled. The filter clears and the list scrolls to the top after each pick. With no matches: "No country matches". Build the 198 rows once and hide rows on filter, so typing stays fast.
  - **Hard:** a labelled text input (autocomplete, autocorrect and spellcheck off), a **Guess** button; Enter submits; the input is cleared after a correct, wrong or repeat guess and kept after unknown/ambiguous.
  - The answer control is focused whenever a new country comes up and after each guess.
- New panel methods (names are up to you): `setMode(mode, level)`, `setChoices([{ id, name }], onPick)`, `setCountryList(countries, onPick)`, `markTried(id)`, `onGuess(fn)`, `clearAnswer()`, `focusAnswer()`. (As built `clearAnswer` is internal; the panel exposes `resetAnswer()` and `lockAnswer()` instead.)
- The start card still fits at 1280 × 720 with Options expanded; the game panel with the Medium list fits too, and doesn't cover the target when it's framed (move or narrow the panel if needed).

## 8. Wiring (`main.js`)
- **Mode dispatch:** a small `MODES = { find: { create, restore }, name: { create, restore } }`. `newGame` and `showStartCard` pick by `settings.mode`. Name games get `level`, `all: countries` and `nearestFn: nearestCountries` (as built `nearestFn` is left to its default, `nearestCountries`).
- **Region:** `applyRegion` is unchanged and runs for both modes (grey-out, pool, home view at the start).
- **Name camera:** each time a country comes up (start, Continue, after correct, after Next): `setCountryTarget(svg, id)` and fly to `fitBox(countryBox(target), …, { pad: 1.5, maxZoom: 6 })` (tune by eye; small countries should still show their neighbours). The pad and zoom stayed; as built it frames the target in the map area the panel doesn't cover (using the panel's width), and since M15 it goes through `fitClear` (`nameView` in `main.js`). After a correct guess, fly straight to the next target (no home view in between). On reveal, clear the target and colour it red as in Find.
- **Results → UI:** `correct` → `setCountryState(id, 'correct')`, `✓ Name`. `wrong` → `flash(id)`, `markTried(id)`, message `That's X, N km away` / `That's X, a neighbour` (put the formatting in `game-panel.js` and test it), tries dots, hint. `repeat` → `You've tried X`. `unknown` → `Not a country I know`. `ambiguous` → `Which one? A or B`. `revealed` → as `reveal()` today, but the message is `It's X`. Only state changes are persisted (not unknown/ambiguous/repeat/ignored).
- **Clicks:** `countryclick` does nothing in a Name game.
- **Continue:** restore with the saved mode's `restore`; paint found/missed; set the target, or show `It's X` + Next if revealed; mark the `tried` countries in the Easy buttons or Medium list.
- **End screen:** `settingsLine` uses the new `describeSettings`. Clear the target. Missed-list clicks fly as before.
- Don't change prefs from a continued game, and don't change a game's settings from the start card (as in M5/M6).

## 9. Debug and docs
- Debug "Settings" row shows the mode and level (through `describeSettings`). In Easy, also show the current choices.
- README: a "Modes" section (both modes; the three Name levels; Hard's typing rules and typos in one paragraph), a short "Alternative names" section pointing at `ALT_NAMES` in `js/names.js`, and the save-shape note updated to `{ mode, level, maxTries, timer, count, region }`.
- `first-steps.md`: add M7 to the milestone table with its brief link, add "M7 changes" for any deviations, update the v1 game summary (it's no longer only Find), merge "Name the country (free type)" and "(from a list)" in the modes table into one Name mode with Easy / Medium / Hard, and note that `altNames` in the data stays empty (the table lives in `js/names.js`).

## Known quirks (accepted)
- With **4 or 5 tries on Easy**, the answer is always reached by elimination. It still counts as missed only if tries run out, so first-try stats are the meaningful number there.
- **Medium is close to Hard with autocomplete:** typing a few letters narrows the list. That's the point of the level (recognising a name rather than recalling its spelling).
- **Hint "Starts with S"** narrows little for S-heavy regions. Fine for now.
- The camera framing gives the region away. That's intended: this mode tests names, not locations.
- Microstates as targets rely on the bold ring. Vatican City inside Rome needs zooming in to see clearly.
- Alt names are a starter set. On Hard, missing ones show "Not a country I know" (no try cost); on Medium, the display name is still in the list. A gap is annoying but never unfair.

## Acceptance checklist
Ticked, with what was and wasn't driven, in `design/milestone-7-notes.md`.

Check in the built-in browser on the dev server (`localhost:8080`, `?seed=42&debug`).
- [ ] The start card shows two mode tiles; the selected one sets the title, intro and Options summary; the Difficulty row (with its description line) appears only for Name; a reload keeps the choices; tiles and the Difficulty row work with the keyboard.
- [ ] Every level, Europe: the target is filled and outlined, the camera frames it with neighbours, and countries outside Europe are grey.
- [ ] **Easy**, Western Africa, count 10: 4 buttons of nearby West African countries; keys 1–4 work; a wrong pick disables its button and flashes the country; same seed + settings → the same choices in the same order.
- [ ] **Medium**: the list shows all 198 countries alphabetically; typing `ivory` shows Côte d'Ivoire; Up/Down/Enter and clicks pick; a wrong pick flashes the country, shows the km message and is struck through; the filter clears after each pick; typing stays smooth.
- [ ] **Hard**: `czech republic`, `CZECHIA` and `Chechia` all count as Czechia. A wrong real country (`Poland` for Czechia): Poland flashes red, `That's Poland, a neighbour`, one try gone. `Poland` again: no try used. `Atlantis`: no try used, the text stays. `Congo`: "Which one?", no try used.
- [ ] Typing `-` or arrows in the Medium filter or the Hard text box doesn't move the map. Esc still pauses.
- [ ] Hint `Starts with …` on the last try; none with 1 try.
- [ ] A microstate target (e.g. Liechtenstein, San Marino) shows a bold ring at any zoom.
- [ ] Skip / out of tries: red, `It's X`, Next flies to the next target. Correct: green, then fly straight on.
- [ ] Mid-game reload in a Name game: Continue resumes Name at its level (same target, tries, marked tried countries) even after switching the tile to Find or changing the difficulty; New game uses the card's choices.
- [ ] An M6 save and prefs (no `mode`) continue as Find with no errors. A bad `mode` or `level` in both falls back to the defaults.
- [ ] Find mode plays exactly as before, and its end line now starts `Find the country · `.
- [ ] End screen: settings line with mode and level; missed list flies; target cleared.
- [ ] `node --test` passes. No console errors.

## Suggested commit order
1. `round.js`: extract the shared core from `find-country.js` (Find tests unchanged) + round tests.
2. `names.js`: `ALT_NAMES`, `AMBIGUOUS`, `normaliseName`, `matchCountry`, `filterCountries` + tests.
3. `nearby.js`: `countryDistanceKm`, `nearestCountries` + tests.
4. `name-country.js` (all three levels) + tests.
5. `settings.js`: `mode`, `level`, `describeSettings` + tests (and the prefs round-trip test).
6. Map: `setCountryTarget`, `--target`, bold microstate ring, typing guard for map keys (not wired).
7. Start card mode tiles and Difficulty row; game panel Easy buttons, Medium list and Hard text box (not wired).
8. Wire in `main.js`: mode dispatch, Name camera, results → UI, saves and Continue.
9. Debug readout, README, tick the checklist, update `first-steps.md`.

## Out of scope (later)
Showing the guessed country's name on the map, a variant with labels, per-level personal bests, a review-missed round, flags/capitals, touch, more projections. (Since done: flags in M8, map labels in M8's Name the flag rework, the review round in M10, per-level bests in M11, capitals in M12, touch in M15.)
