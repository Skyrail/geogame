# Milestone 8: Flags

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-7.md` + `design/milestone-7-notes.md` for what exists (M7 is ✅ Done).

**Status: ✅ Done** (as-built notes: `design/milestone-8-notes.md`; deviations are also under "M8 changes" in `first-steps.md`). **Name the flag was reworked after the first build:** it is played by clicking the country on a labelled map, with Find's game and no levels (see "Follow-ups" in the notes). The Name the flag rows below describe the first build.

## Goal
Add **flags**, as two new game modes plus a small extra for the old ones:
- **Name the flag** (flag → country): a flag is shown, the player names its country. Easy / Medium / Hard work exactly as in Name the country.
- **Pick the flag** (country → flag): a country is highlighted on the map, the player picks its flag from images. Easy / Medium / Hard change how many flags and how similar they are.
- **Flags beside answers**: in Find and Name games, the answer message shows the country's flag (`✓ Mali` + flag, `That's Mali, 1,240 km away` + flag). A new **On / Off** option, default **On**.
- **Flags in the missed list**: the end-screen missed list shows each country's flag.

The start card gets **four mode tiles**. Region, countries, tries and timer work in every mode. One saved game at a time, as now.

## Starting point (end of M7, `2c801fd`)
- Modes: `js/modes/round.js` (shared core), `find-country.js`, `name-country.js` (`createNameCountry(countries, { rng, limit, maxTries, level, all, nearestFn })`, `pick(id)`, `guessText(str)`, `choices`, `tried`, `hint`).
- `js/settings.js`: `DEFAULT_SETTINGS = { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: null }`, `MODE_OPTIONS = ['find','name']`, `LEVEL_DESCRIPTIONS` (one set, Name wording), `describeSettings`.
- `js/ui/game-panel.js`: two mode tiles, Difficulty row (Name only), Easy buttons (keys 1–4), Medium list, Hard text box, docked top right (`gp-side`, 300 px). The camera frames the target in the map area left of the panel.
- `js/ui/end-panel.js`: end-screen side panel with the missed list (click flies to the country).
- `js/main.js`: `MODES = { find, name }` dispatch; Name camera frames the target with its neighbours; map clicks ignored in Name.
- Data: `data/countries.json` has `iso2` per country. No flag files yet (`flags/` is only in the plan). Tests: `node --test` (181 passing).

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code, **at runtime or in tooling**.
- Node built-ins only for tools and tests.
- Static site, nothing fetched from third parties at runtime. Desktop first.
- One numbered step below = one commit.
- Browser checks: built-in browser, dev server at `localhost:8080`. Chrome-based only; no Firefox testing or gap-flagging until the end of the project.

## Decisions
| Topic | Decision |
|---|---|
| Scope | Flags only: two modes, flags beside answers, flags in the missed list. No review round, bests, export/import or timed rounds (stay in "Later") |
| Modes | `settings.mode: 'find' \| 'name' \| 'flag-name' \| 'flag-pick'`. Tile labels: **Find the country**, **Name the country**, **Name the flag** ("Name the country from its flag"), **Pick the flag** ("Pick the flag of the highlighted country"). Old saves/prefs keep working (unknown or missing mode → `'find'`) |
| Mode picker | **Four tiles** in a 2 × 2 grid, still one radio group with arrow keys. The start card must still fit 1280 × 720 with Options expanded (shorten tile subtitles if needed). (Since M12 six tiles in a 2 × 3 grid) |
| Shape | `settings = { mode, level, maxTries, timer, count, region, showFlags }`. `showFlags: true` by default; missing → `true`. `level` applies to every mode except Find |
| Difficulty row | Shown for every mode except Find (after the follow-up, not for Name the flag either). The one-line description **follows mode and level** (see below), so `LEVEL_DESCRIPTIONS` becomes `LEVEL_DESCRIPTIONS[mode][level]` |
| Flags beside answers | New **Flags beside answers** row `[On] [Off]`, shown only for Find and Name (the flag modes always show flags; since M12 also for the capital modes). Flag is a small inline image next to the message after a correct answer, a wrong guess (the **guessed** country's flag) and a reveal. Not in the prompt, so it never gives an answer away |
| Missed list flags | Each entry in the end-screen missed list gets a small flag (~24 px wide, aspect kept) before the name. Always in the flag modes; in Find and Name it follows the game's `showFlags`. Clicking the entry flies as before |
| Flag files | `flags/<iso2>.svg` for all 198 countries, true proportions, from **hjnilsson/country-flags** at a **pinned commit** (`COMMIT` in `tools/fetch-flags.mjs`). Licence is checked per file group and recorded in `flags/CREDITS.md`. No emoji flags |
| Name the flag: logic | Reuses `createNameCountry` **unchanged**: same levels, tries, hint, km message, typo rules. Only the presentation differs (a flag image instead of a highlight). (Since the follow-up: Find's game, `createFindCountry`, with the subregion hint) |
| Name the flag: map | The target is **not** highlighted and the camera does **not** fly to it (that would answer the question). The map stays at the region's home view, countries outside the region grey. Map clicks do nothing. After an answer (correct or revealed) the country is coloured green/red and the camera behaves as in Find (fly to it, then home when the next flag comes up) |
| Name the flag: panel | Standard 300 px side panel. The flag fills the panel width (max height ~160 px, aspect kept), with the answer control (buttons / list / text box) under it. Label: `Name this flag:` (since the follow-up: label `Whose flag?` and no answer control; the answer is a click on the map) |
| Pick the flag: logic | New `js/modes/flag-pick.js`, built on `round.js`. API mirrors Name's Easy/Medium: `pick(id)`, `choices`, `tried`, `hint`. Hard levels here are **bigger choice sets**, since you can't type a flag |
| Pick the flag: levels | **Easy:** 4 flags — the answer + 3 picked from its 6 nearest playable countries (same as Name Easy). **Medium:** 4 flags — the answer + up to 3 **look-alikes** (`SIMILAR_FLAGS`), topped up with random countries from all 198. **Hard:** 8 flags — the answer + up to 4 look-alikes, topped up randomly. All order-shuffled with `rng`; same seed + settings → same choices. Choices are always saved |
| Pick the flag: map | Same as Name: target filled with `--target` and outlined, camera frames it with its neighbours, microstate ring always bold, clicks ignored |
| Pick the flag: panel | **Wider side panel** (`gp-side gp-wide`, ~440 px; tune by eye) so flags are big enough to tell apart. Label `Pick the flag:`. Grid: Easy/Medium 2 × 2 (flags ~190 px wide), Hard 4 × 2 (~96 px wide). Each cell has a fixed-aspect box (3:2) with the flag letterboxed inside, so odd shapes (Nepal, Qatar, Switzerland) keep true proportions without uneven rows. Numbered 1–4 / 1–8 (keys pick, except while typing). A wrong flag is dimmed, crossed and disabled |
| Camera with the wide panel | The target framing uses the **current** panel width, so it's framed in the map area left of the wider panel. One helper reads the panel's width (`panelInset()` or similar) for every framing call, rather than a 300 px constant. (As built: the game panel's `width` getter; since M15 `main.js` measures the panels itself through `coverInset` in `js/layout.js` and the getter is gone) |
| Wrong guess (all flag modes) | Costs a try. The **guessed** country flashes red on the map, and the message is `That's Mali, 1,240 km away` / `That's Mali, a neighbour` plus its flag, same wording as Name |
| Hint | Last try, never with 1 try: `Starts with M` (the target country's initial) in both flag modes (since the follow-up, Name the flag gives Find's subregion hint) |
| Reveal / correct | As Name: green `✓ Mali` + flag; out of tries or Skip: red `It's Mali` + flag, then **Next** |
| Saves | `settings.mode` records the mode. Name the flag saves like Name; Pick the flag saves `tried` and `choices` like Name Easy. No new save version. Continue resumes the saved mode whatever tile is selected |
| Status / end | Settings line gains the new labels: `Pick the flag (hard) · Europe: all 49 countries · 3 tries · timer on`. The line doesn't mention `showFlags` |
| Accessibility | A flag shown **as the question** has no `alt` text naming the country (empty alt + `aria-label="Flag to identify"`); a flag shown **after** the answer or in the missed list has `alt="Flag of Mali"` (or empty alt where the name is right beside it). Pick-the-flag buttons are labelled "Flag 1", "Flag 2", … (never the country name) |
| Loading | The next flag(s) are preloaded when a country comes up, so there's no blank flash between questions |

## Assumptions to confirm
Calls made where the scoping answers didn't settle things. Veto freely before building.
1. Mode labels and ids (`flag-name`, `flag-pick`; "Name the flag", "Pick the flag").
2. In Name the flag, the map neither highlights nor flies to the target, and reverts to Find-style behaviour after the answer.
3. The `Starts with M` hint also applies in Pick the flag (it's a letter of the answer country, which the player doesn't see named).
4. Look-alike table is hand-written and starter-sized; missing pairs are topped up randomly, so it's never unfair.
5. Only Pick the flag gets the wider panel; Name the flag keeps 300 px (one flag fits fine). Missed-list flags in Find/Name follow `showFlags`.
6. Name the flag's Easy distractors are the 3 nearest-neighbour names, same as Name Easy (no flag-similarity logic for names).

## Deliverables
```
tools/fetch-flags.mjs         // NEW: downloads the 198 SVGs at a pinned commit, writes flags/ + CREDITS.md skeleton
tools/check-flags.mjs         // NEW: validates flags/ against data/countries.json (files, SVG sanity, sizes, credits)
flags/<iso2>.svg, flags/CREDITS.md   // NEW, committed
js/flags.js                   // NEW: flagUrl, SIMILAR_FLAGS, similarFlags (pure)
js/modes/flag-pick.js         // NEW: Pick the flag (pure, on round.js)
js/settings.js                // CHANGED: mode list, showFlags, LEVEL_DESCRIPTIONS[mode][level], describeSettings
js/ui/game-panel.js           // CHANGED: four tiles, Flags beside answers row, flag question, wide flag grid, answer-flag messages
js/ui/end-panel.js            // CHANGED: flags in the missed list
js/main.js                    // CHANGED: MODES dispatch, flag-name map behaviour, flag-pick wiring, panel-width framing, saves/Continue, showFlags
js/debug.js                   // CHANGED: choices for flag-pick
index.html, css/main.css      // CHANGED: tiles grid, flag image, wide panel, flag grid, missed-list flags
tests/flags-assets.test.mjs, tests/flags.test.mjs, tests/flag-pick.test.mjs   // NEW
tests/settings.test.mjs, tests/store.test.mjs, tests/game-panel.test.mjs, tests/end-panel.test.mjs (new or changed)   // CHANGED
README.md                     // CHANGED
```

## 0. Verify M7's untested paths first
M7's notes list things that weren't driven in the browser. Before new work, do one short pass on `localhost:8080` (`?seed=42&debug`) and fix any bug as its own small commit (`M7 fix: …`). **No new code if all pass.**
- Mode tiles and the Difficulty row with the **keyboard** (Tab, arrows, Space).
- Medium: **Up/Down** moves the active row, **row click** picks, tried rows are skipped.
- Find: clicking countries (correct, wrong, ocean, grey) still works after the `isName()` guard.
- End screen: clicking an entry in the **missed list** flies to it and outlines it.
- Continue after changing the card's tile **and** difficulty: the game keeps its own saved mode and level.
- Report results in the M8 as-built notes; don't add a milestone checklist item for it.

## 1. Flag assets (`tools/`, `flags/`)
- `tools/fetch-flags.mjs`: reads `data/countries.json`, and for each country downloads `svg/<iso2 lower-case>.svg` from the **pinned commit** of `hjnilsson/country-flags` (`raw.githubusercontent.com/<sha>/…`) with Node's built-in `fetch`. The commit SHA is a constant at the top of the script. It writes `flags/<iso2>.svg` and reports any country with no file.
- `flags/CREDITS.md`: the source repo and commit, its licence statement, and one line per file group (or per file where the licence differs). **Check the repo's licence text and spot-check the Commons pages for a sample** (include `tw`, `ps`, `xk`, `eh`, `va`); don't assume. If any country's flag has an unclear licence, stop and ask.
- Handle name mismatches explicitly (Kosovo, Western Sahara, Palestine, Taiwan): a small `FLAG_FILE_OVERRIDES` map in the script, with the reason beside each.
- `tools/check-flags.mjs` and `tests/flags-assets.test.mjs`: every country has `flags/<iso2>.svg`; each parses as SVG (root `<svg>` with a `viewBox` or width/height, no `<script>`, no external `href`); no file over a size cap (start at 150 KB, log the biggest 5 and the total); every file appears in `CREDITS.md`; no file without a country.
- If the total is large (> ~4 MB), note it in the as-built notes. No minifier dependency; accept it unless it hurts load.

## 2. Flag helpers (`js/flags.js`, pure)
```js
flagUrl(country)                      // 'flags/ml.svg' (lower-case iso2)
export const SIMILAR_FLAGS = { /* id → [ids] */ };   // as built: buildSimilarTable(SIMILAR_GROUPS), from a hand-written list of groups
similarFlags(id, n, table?)           // up to n look-alike ids, in table order, never including id
```
- Starter `SIMILAR_FLAGS` (as built, the groups below are `SIMILAR_GROUPS`; check each id against the data; add freely; entries are mutual in practice): Romania/Chad/Andorra, Indonesia/Monaco/Poland, Ireland/Côte d'Ivoire/Italy, Netherlands/Luxembourg/Russia, Australia/New Zealand, Norway/Iceland/Finland/Sweden/Denmark, Venezuela/Colombia/Ecuador, Mali/Guinea/Senegal, Slovakia/Slovenia/Russia, Austria/Latvia/Lebanon, Yemen/Syria/Iraq/Egypt/Sudan, Bolivia/Ghana.
- **Rule-based tests** (the table is meant to be tweaked): every key and every listed id is a country id; no id lists itself; no duplicates inside a list; `similarFlags` respects `n`, order and the `table` argument; a tiny fake table proves the logic doesn't depend on real data.

## 3. Pick the flag (`js/modes/flag-pick.js`, pure)
```js
createFlagPick(countries, { rng, limit, maxTries, level, all, nearestFn, similarFn })
restoreFlagPick(countries, data, { maxTries, level, all, rng, nearestFn, similarFn })
// round core plus: pick(id) → { type: 'correct'|'wrong'|'ignored', id, km?, triesLeft, hint, revealed?, targetId? }
//                  choices  → [{ id }] in display order; tried; hint
```
- Choice sizes and sources per level are in Decisions. `all` is every country; choices are made when a country comes up (`onAdvance`, as Name's Easy does) and **never contain the same id twice**.
- `pick(id)` accepts only ids in `choices` and not in `tried`; anything else → `ignored`. A wrong pick: `misses++`, `km = countryDistanceKm(guessed, target)`, id added to `tried`. Reveal as in Name.
- `toJSON()` adds `tried` and `choices` (ids, in order). Restore checks: `tried.length === misses`, every tried id is a real country and not the target, and `choices` has the target, is unique, matches the level's size and is from `all` (otherwise make new choices).
- Tests: a full game per level plays to `complete`; choices have the right size, contain the target, are unique; Easy picks the other 3 from the 6 nearest; Medium/Hard use `similarFn` first and top up from `all`; same seed → same choices; round-trip through toJSON/restore; wrong/ignored/skip/endEarly effects on tries; hint on the last try and never with 1 try; works with a fake `similarFn` and tiny fake countries.

## 4. Settings (`settings.js`)
```js
export const MODE_OPTIONS = ['find', 'name', 'flag-name', 'flag-pick'];
export const MODE_LABELS = { find: 'Find the country', name: 'Name the country', 'flag-name': 'Name the flag', 'flag-pick': 'Pick the flag' };
export const LEVEL_DESCRIPTIONS = {
  name:        { easy: 'Pick from 4 nearby countries', medium: 'Pick from a list of all countries', hard: 'Type the name, no suggestions' },
  'flag-name': { easy: 'Pick from 4 nearby countries', medium: 'Pick from a list of all countries', hard: 'Type the name, no suggestions' },   // dropped in the follow-up
  'flag-pick': { easy: 'Pick from 4 nearby flags', medium: 'Pick from 4 look-alike flags', hard: 'Pick from 8 flags, including look-alikes' },
};
export const DEFAULT_SETTINGS = { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: null, showFlags: true };   // later + showNames (after M10), countdown (M14)
export const LEVEL_MODES = ['name', 'flag-name', 'flag-pick'];    // modes that use level; after the follow-up ['name', 'flag-pick'], M12 adds 'capital-name'
```
- `normaliseSettings`: `mode` and `level` as now with the new list; `showFlags` kept only if boolean, else `true`.
- `describeSettings`: the mode label first, the level in brackets for every mode in `LEVEL_MODES`. Find unchanged (`Find the country · …`).
- Tests: defaults; bad `mode`/`showFlags` → defaults; an M7 settings object loads with `showFlags: true`; each mode's `describeSettings`; `LEVEL_DESCRIPTIONS` covers every mode in `LEVEL_MODES` × level; prefs round-trip with `showFlags`.

## 5. Start card, panels and messages (`game-panel.js`, `end-panel.js`, markup, CSS; not wired)
```
┌─────────────────────┐ ┌─────────────────────┐
│ ◉ Find the country  │ │ ○ Name the country  │
└─────────────────────┘ └─────────────────────┘
┌─────────────────────┐ ┌─────────────────────┐
│ ○ Name the flag     │ │ ○ Pick the flag     │
└─────────────────────┘ └─────────────────────┘
▾ Options: Pick the flag (hard) · Europe: all 49 countries · 3 tries · timer on
  Region      [Europe (49) ▾]
  Difficulty  [Easy] [Medium] [Hard]        ← every mode except Find
              Pick from 8 flags, including look-alikes
  Countries   [All] [50] [20] [10]
  Tries       [1] [2] [3] [4] [5]
  Timer       [On] [Off]
  Flags beside answers  [On] [Off]          ← Find and Name only
[Play]
```
Pick the flag, Hard (wide panel, ~440 px):
```
┌ Pick the flag: ─────────────────────────┐
│ ┌──┐ ┌──┐ ┌──┐ ┌──┐                     │
│ │1 │ │2 │ │3 │ │4 │                     │
│ └──┘ └──┘ └──┘ └──┘                     │
│ ┌──┐ ┌──┐ ┌──┐ ┌──┐                     │
│ │5 │ │6 │ │7 │ │8 │                     │
│ └──┘ └──┘ └──┘ └──┘                     │
│ ●●○  Starts with R            [Skip]    │
└─────────────────────────────────────────┘
```
- Tiles built from `MODE_OPTIONS` / `MODE_LABELS`. Each has a short subtitle. `introText(mode, maxTries)` gets two new cases ("Name the country from each flag. 3 tries each." / "Pick the flag of each highlighted country. 3 tries each.").
- Difficulty row description updates from `LEVEL_DESCRIPTIONS[mode][level]`; row hidden for Find. The **Flags beside answers** row is hidden for the two flag modes.
- **Flag question** (Name the flag): `setFlagQuestion(url | null)` shows the flag image in the panel (empty alt, `aria-label`); the answer control below it is the existing Easy/Medium/Hard one, driven by the same panel methods as Name.
- **Wide panel** (Pick the flag): `setWide(bool)` toggles `gp-wide`. The panel exposes its current width (or the map code reads it) so framing can use it. (Since then `setWide` is gone, `setMode` toggles `gp-wide` from `modeUi(mode).wide`, which since M12 also covers Name the capital, and `main.js` reads the panel's width itself.)
- **Flag grid** (Pick the flag): `setFlagChoices([{ id, url }], onPick)`, `markTried(id)` (existing). Grid 2 × 2 or 4 × 2, fixed 3:2 cells with letterboxed flags, keys 1–N pick (except while typing), focus handling as for Easy.
- **Answer messages:** `formatAnswer(result, { name, flagUrl, showFlag })` (in `game-panel.js`, tested; later options add Find's and the capital modes' wording and the countdown's `Time's up!`) returns the message plus an optional flag `<img>`. Correct: `✓ Mali` + flag. Wrong: `That's Mali, N km away` / `a neighbour` + the guessed country's flag. Reveal: `It's Mali` + flag. With `showFlag` false (Find/Name with the option Off) the text is unchanged from M7.
- **Missed list:** `end-panel.js` takes a `showFlags` flag and a `flagUrl` function; each missed entry gets a small flag before the name. Without flags it's unchanged from M7.
- Fit at 1280 × 720: the start card with Options expanded; the wide Pick-the-flag panel (Hard grid included) leaves the framed target visible; the end panel with flags in a long missed list still scrolls.
- Tests: `introText` for each mode; difficulty row/description per mode; flags row only for Find/Name; `formatAnswer` for each result with the option on and off; the question flag has no country name in `alt` or `aria-label`; missed-list entries have flags only when asked.

## 6. Wiring (`main.js`, `debug.js`)
- **Dispatch:** `MODES` gains `'flag-name'` (uses `createNameCountry` / `restoreNameCountry`; since the follow-up, Find's) and `'flag-pick'` (uses `createFlagPick` / `restoreFlagPick` with `similarFn: similarFlags`). `newGame`, `showStartCard`, Continue pick by `settings.mode`.
- **Panel-width framing:** replace any fixed 300 px inset in camera framing with the panel's current width, so Name, Pick the flag (wide) and the end panel all frame in the visible map area.
- **Name the flag:** on each new country, show its flag in the panel, **no** target highlight, **no** camera move (home view). After an answer: colour and fly as Find does. Result handling reuses Name's, with `formatAnswer` for messages.
- **Pick the flag:** wide panel on; `setCountryTarget`, camera frame, flag buttons from `game.choices`. Wrong flag → `flash(id)` of the guessed country, `markTried`, `formatAnswer`. Wide panel off when the game ends or exits.
- **Flags beside answers:** Find and Name messages go through `formatAnswer` with `showFlag = settings.showFlags`. A continued game uses its **own** saved setting.
- **End screen:** pass `showFlags` (always true for flag modes, the game's setting otherwise) to the end panel.
- **Clicks:** map clicks still do nothing in every non-Find mode.
- **Preload:** when a country comes up, preload its flag (Name the flag) or its choices' flags (Pick the flag); preload the next in the order too.
- **Continue:** restore with the saved mode's `restore`; paint found/missed; set the flag question or the target; mark `tried` choices; if revealed, show `It's X` + flag + Next.
- Debug row shows the mode and level through `describeSettings`; for `flag-pick` and Easy-level Name, also list the current choices.
- Don't change prefs from a continued game, and don't change a game's settings from the start card (as in M5–M7).

## 7. Docs
- README: update **Modes** with Name the flag, Pick the flag, the levels' meaning, Flags beside answers and missed-list flags; add a **Flags** section (source repo + commit, how to refresh with `tools/fetch-flags.mjs`, `flags/CREDITS.md`, how to tweak `SIMILAR_FLAGS`); update the save-shape note to `{ mode, level, maxTries, timer, count, region, showFlags }`.
- `first-steps.md`: add M8 to the milestone table, "M8 changes" for any deviations, update the Game summary and the modes table (Flags row becomes the two modes), `flags/` and `js/flags.js` / `js/modes/flag-pick.js` in the file layout, and remove "Flag shown beside answers" and the flags item from "Later". Mark the M7 brief's status as ✅ Done.
- `design/milestone-8-notes.md` with commits, deviations, the Step 0 results and the ticked checklist.

## Known quirks (accepted)
- **Flags give away less in some regions than others** (e.g. Nordic cross flags). Look-alikes in Medium/Hard make that a feature, not a bug.
- **Pick the flag, Easy** with 4–5 tries is solved by elimination, as in Name Easy; first-try stats are the meaningful number.
- **Name the flag's Hard level** accepts typos and alt names exactly as Name the country does; `ALT_NAMES` stays the only place for alternative names.
- **Disputed or unusual flags** (Taiwan, Palestine, Kosovo, Western Sahara, Vatican City) are included because the countries are in the game. Their files must still pass the licence check.
- Flags that are nearly identical at small size (Chad / Romania) are the point of Medium/Hard, so some picks will feel unfair at a glance.
- The wide panel leaves less map for the target in Pick the flag; framing compensates, but very wide countries (Russia, Canada) may sit tight against the panel.

## Acceptance checklist
Ticked, with what was and wasn't driven, in `design/milestone-8-notes.md`.

Check in the built-in browser on the dev server (`localhost:8080`, `?seed=42&debug`).
- [ ] The start card shows four tiles in a 2 × 2 grid; the selected one sets the title, intro and Options summary; arrow keys move between tiles; the card fits 1280 × 720 with Options open; a reload keeps the choices.
- [ ] Difficulty row (with its mode-specific description) shows for Name, Name the flag and Pick the flag, not Find. **Flags beside answers** shows for Find and Name only.
- [ ] **Name the flag**, Europe: a flag is shown in the panel; no target highlight; the camera stays at the home view; outside countries grey; Easy / Medium / Hard answer controls work as in Name; a correct answer colours the country green and shows `✓ Name` with its flag.
- [ ] Name the flag, wrong answer: guessed country flashes red, `That's Poland, a neighbour` + Poland's flag, one try gone; a repeated Hard guess is free; `Starts with …` on the last try, none with 1 try.
- [ ] **Pick the flag**, Easy: the panel is wide; target filled and framed in the map area left of it; 4 flags (nearby countries); keys 1–4 pick; a wrong flag is dimmed and disabled and its country flashes; same seed + settings → same flags in the same order.
- [ ] Pick the flag, Medium: 4 flags incl. look-alikes where the table has them (e.g. Romania → Chad/Andorra in the set). Hard: 8 flags in a 4 × 2 grid, keys 1–8, flags big enough to tell Romania from Chad; odd-shaped flags (Nepal, Switzerland) keep their proportions.
- [ ] A microstate target (Liechtenstein, San Marino) in Pick the flag shows the bold ring at any zoom.
- [ ] Find and Name with **Flags beside answers On**: correct, wrong and reveal messages carry the flag. Off: messages are exactly as in M7.
- [ ] End screen: the missed list shows flags in both flag modes, and in Find/Name when Flags beside answers is On (none when Off); clicking an entry still flies to it; the settings line shows the mode label and level.
- [ ] The question flag has no country name in its `alt` / `aria-label`; answer flags do.
- [ ] Skip / out of tries: red, `It's X` + flag, Next moves on, no blank flag flash between questions.
- [ ] Mid-game reload in each flag mode: Continue resumes the same mode, level, target/flag, tries and marked choices (and the wide panel for Pick the flag), even after switching the card's tile or difficulty. An M7 save/prefs (no `showFlags`) continues with flags On; bad `mode` or `showFlags` falls back to defaults.
- [ ] Find and Name otherwise play exactly as in M7 (panel width and framing unchanged).
- [ ] `node --test` passes (flag asset tests included). No console errors.

## Suggested commit order
0. (If needed) `M7 fix:` commits from the verification pass.
1. Flag assets: `fetch-flags.mjs`, `flags/`, `CREDITS.md`, `check-flags.mjs` + asset tests.
2. `js/flags.js`: `flagUrl`, `SIMILAR_FLAGS`, `similarFlags` + tests.
3. `flag-pick.js` + tests.
4. `settings.js`: modes, `showFlags`, per-mode descriptions + tests.
5. Start card tiles, flags row, flag question, wide panel + flag grid, `formatAnswer`, missed-list flags (not wired) + tests.
6. Wire in `main.js` (dispatch, panel-width framing, flag-name behaviour, flag-pick, flags beside answers, end panel, saves/Continue); debug.
7. README, `first-steps.md`, M8 notes, tick the checklist.

## Out of scope (later)
Flag-similarity logic for Name the flag's Easy names, capitals and languages, review-missed round, personal bests/history, export/import saves, timed rounds, touch, more projections. (Since done: the review round in M10, bests and history in M11, capitals in M12, export/import in M13, timed rounds in M14, touch in M15.)
