# Milestone 6: Regional Games

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-5.md` (plus "M5 changes" in `first-steps.md`) for what exists.

**Status: ✅ Done** (commits `49fc73f`…`42108fa`; deviations are listed under "M6 changes" in `first-steps.md`)

## Goal
Players can play a single region instead of the whole world: a **continent** (Africa, Americas, Asia, Europe, Oceania) or one of 17 **regions** (e.g. "Western Africa", "Caribbean", "Micronesia & Polynesia"). Countries outside the region are **greyed out and unclickable** (no try cost), and the camera frames the region. Region combines with the M5 settings (short mode, tries, timer) and is remembered and saved like them.

**The region list is meant to be tweaked.** Everything about which regions exist, what they contain and how they're named lives in one data table in `js/regions.js`. Nothing else hard-codes a region name, count or membership, and the tests check rules (every country in exactly one region) instead of fixed numbers. See "Tweaking regions".

## Starting point (end of M5, `803bb53`)
- `js/settings.js`: `DEFAULT_SETTINGS = { maxTries: 3, timer: true, count: null }`, `normaliseSettings`, `describeSettings(settings, totalCountries)`.
- `js/modes/find-country.js`: `createFindCountry(countries, { rng, limit, maxTries })`, `restoreFindCountry(countries, data, { maxTries })`. The hint (a country's `subregion`) shows on the last try, never with 1 try.
- `js/store.js`: game save (`geogame.v1.game`, `settings` is an object) and prefs (`geogame.v1.prefs`). Both go through `normaliseSettings`.
- `js/map/render.js`: `setCountryState(svg, id, state)`, `setCountryHighlight(svg, id)` (a separate `data-highlight` attribute), `countryBox(country, projection)`. Microstates are separate circles.
- `js/map/viewport.js`: `fitBox(box, w, h, { pad, maxZoom })`, `reset`, `wrapX`; the map wraps east–west (3 copies).
- `js/main.js`: `newGame()`, `flyToDefaultView()` (used after a correct guess and after Next on a revealed country; today it flies to `vp.reset`, the whole world).
- Data: every country has `subregion` (a UN subregion name); 198 countries over 22 subregions (2–18 each). Overseas parts belong to their parent country's polygons.
- Tests: `node --test`.

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code.
- Node built-ins only for tools and tests.
- Static site. Desktop first, Pointer Events throughout.
- One numbered step below = one commit.

## The regions
Raw UN subregions with fewer than 6 countries are merged into a neighbour, so every region has 6 or more countries. A region is a list of UN subregion names; a continent is a list of regions.

| Continent | Region (id) | UN subregions it holds | Countries |
|---|---|---|---|
| **Africa** | Eastern Africa (`eastern-africa`) | Eastern Africa | 18 |
| | Western Africa (`western-africa`) | Western Africa | 16 |
| | Middle & Southern Africa (`middle-southern-africa`) | Middle Africa, Southern Africa | 14 |
| | Northern Africa (`northern-africa`) | Northern Africa | 7 |
| **Americas** | Caribbean (`caribbean`) | Caribbean | 13 |
| | South America (`south-america`) | South America | 12 |
| | North & Central America (`north-central-america`) | Northern America, Central America (includes Mexico) | 10 |
| **Asia** | Western Asia (`western-asia`) | Western Asia | 18 |
| | Central & Southern Asia (`central-southern-asia`) | Central Asia, Southern Asia | 14 |
| | South-Eastern Asia (`south-eastern-asia`) | South-Eastern Asia | 11 |
| | Eastern Asia (`eastern-asia`) | Eastern Asia | 6 |
| **Europe** | Southern Europe (`southern-europe`) | Southern Europe | 16 |
| | Eastern Europe (`eastern-europe`) | Eastern Europe (includes Russia) | 10 |
| | Northern Europe (`northern-europe`) | Northern Europe | 10 |
| | Western Europe (`western-europe`) | Western Europe | 9 |
| **Oceania** | Micronesia & Polynesia (`micronesia-polynesia`) | Micronesia, Polynesia | 8 |
| | Australasia & Melanesia (`australasia-melanesia`) | Australia and New Zealand, Melanesia | 6 |

Continent ids: `africa`, `americas`, `asia`, `europe`, `oceania`. **Continent overrides:** Cyprus, Georgia, Armenia and Azerbaijan are in **Europe** for continent games, but stay in the **Western Asia** region (so Europe has 49, Asia 45, Western Asia as a region 18). Turkey stays in Asia. Continent sizes: Africa 55, Americas 35, Asia 45, Europe 49, Oceania 14 (these numbers are for reference, not hard-coded anywhere).

## Decisions
| Topic | Decision |
|---|---|
| Scope | Regional games only. Per-country countdown, review-missed round etc. stay in "Later" |
| Choices | World (default), 5 continents, 17 regions: 23 in all |
| Region data | One table in `js/regions.js` (below). Ids are stable slugs used in prefs and saves; labels are free text and can change without breaking anything |
| Shape | `settings = { maxTries, timer, count, region }`, `region: null \| string` (a continent or region id) |
| Picker | A **Region** row in the existing Options disclosure: a native `<select>` with `World`, then a "Continents" group, then one group per continent holding its regions. Each option shows its country count, e.g. `Western Africa (16)` |
| Short mode | Cap at region size: the game plays `min(count, region size)`. A count at or above the region size means all of it. The count buttons stay enabled |
| Hint | Still the country's UN subregion. It is **hidden when every country in the region shares one subregion** (it would be the same for all of them, e.g. Caribbean, Western Asia) and **shown otherwise** (World, continents, and merged regions such as Middle & Southern Africa, where it tells the two parts apart). Worked out from the data, never listed by hand. With 1 try there is still no hint |
| Outside countries | Greyed (new `--outside` theme variable), no hover effect, **clicks ignored** (no try cost, no message). Microstate rings of outside countries are hidden too. Inside the region nothing else changes: any click on an in-region country costs a try, even in a short game where that country isn't one of the targets |
| Camera | The game's "home view" is the region's frame: used when a game starts or continues, and by `flyToDefaultView()` after each answer. The player can still pan and zoom the whole world. The manual reset button/key keeps going to the whole world |
| Remembered / saved | `region` goes in the prefs and in each game's save with the other settings. Old saves and prefs without `region` become `null` (World). An id that no longer exists (after a tweak) also becomes `null`. No new save version |
| End screen | The settings line gains the region, e.g. `Western Africa: 10 of 16 countries · 3 tries · timer on` |

## Tweaking regions
All in `js/regions.js`:
- **Merge, split, rename or move a region:** edit the `REGIONS` table (its `subregions` list, `label`, `continent`). That's all. The dropdown, counts, grey-out, summary text and framing follow.
- **Move one country between continents:** add it to `CONTINENT_OVERRIDES`.
- **Change the camera for a region:** add or edit its entry in `REGION_FRAMES` (a lon/lat box). With no entry the frame is automatic.
- **Renaming a label is free.** Changing an **id** makes old saved games and prefs fall back to World (never an error), so keep ids when you only mean to rename.
- The tests check rules, not numbers: every UN subregion in the data is in exactly one region, every region is in exactly one continent, ids are unique and valid, every `REGION_FRAMES` key is a real id, every country is in exactly one region and one continent. A tweak that breaks a rule fails a test with a clear message; one that keeps them just works.

## Deliverables
```
js/regions.js              // NEW: the REGIONS table + helpers (pure)
js/map/region-view.js      // NEW: region frame box, wrap-around, manual frames (pure)
js/settings.js             // CHANGED: `region` key, describeSettings with region
js/modes/find-country.js   // CHANGED: `hints` option
js/map/render.js           // CHANGED: setOutsideRegion(), microstate handling
js/ui/game-panel.js        // CHANGED: Region select in Options
js/main.js                 // CHANGED: pool, limit, hints, outside set, home view, saves
js/debug.js                // CHANGED: region in the settings row
index.html, css/main.css, css/theme.css   // CHANGED: select markup/styles, --outside
tests/regions.test.mjs        // NEW
tests/region-view.test.mjs    // NEW
tests/settings.test.mjs       // CHANGED
tests/find-country.test.mjs   // CHANGED
README.md                     // CHANGED
```

## 1. Regions module (`js/regions.js`, pure)
```js
// The only place that names regions. Order here = order in the dropdown.
export const CONTINENTS = [
  { id: 'africa', label: 'Africa' },
  { id: 'americas', label: 'Americas' },
  { id: 'asia', label: 'Asia' },
  { id: 'europe', label: 'Europe' },
  { id: 'oceania', label: 'Oceania' },
];
export const REGIONS = [
  { id: 'eastern-africa', label: 'Eastern Africa', continent: 'africa', subregions: ['Eastern Africa'] },
  { id: 'middle-southern-africa', label: 'Middle & Southern Africa', continent: 'africa', subregions: ['Middle Africa', 'Southern Africa'] },
  // … one entry per row of "The regions" table
];
export const CONTINENT_OVERRIDES = { CYP: 'europe', GEO: 'europe', ARM: 'europe', AZE: 'europe' };

regionOf(country)                      // → region id (via the country's subregion)
continentOf(country)                   // → continent id (override first, else the region's continent)
REGION_IDS                             // every valid choice: continent ids + region ids
regionOptions(countries)               // → [{ id, label, kind: 'continent'|'region', continent, count }], dropdown order
countriesInRegion(countries, id)       // → the countries in it (all for null or an unknown id)
regionLabel(id)                        // → 'Europe', 'Western Africa', 'World'
hasMixedSubregions(countries, id)      // → true when its countries span more than one UN subregion (hint is useful)
```
*(As built every helper takes an optional last `table` argument (default `DEFAULT_TABLE`, the three tables above), which the fake-table tests use; `REGION_IDS` is `regionIds()`. A later fix (`6d7b2b0`) added `restorePool(countries, id, extraIds)`: a continued game's pool keeps any saved-order countries the region no longer holds.)*
- Membership of a **region** comes only from `subregions`, so the four overridden countries are in `western-asia`. Membership of a **continent** uses `continentOf` (so they are in `europe`).
- Everything (options, counts, membership, mixed-subregion check) is computed from the table and the country data. No counts or names are written anywhere else.
- Tests (using `data/countries.json`), all rule-based:
  - every UN subregion present in the data appears in exactly one region's `subregions`; no `subregions` entry is missing from the data;
  - every region names an existing continent; every continent has at least one region;
  - ids are unique across continents and regions (so a select can hold both) and look like slugs;
  - every country is in exactly one region and exactly one continent; continent sizes add up to the country total;
  - each override lands its country in the continent given, and leaves its region unchanged;
  - `regionOptions` counts equal `countriesInRegion` lengths; `REGION_IDS` equals the set of ids;
  - `hasMixedSubregions` is false for a single-subregion region (e.g. `caribbean`), true for a merged one (`middle-southern-africa`), a continent and `null`;
  - unknown id → all countries.
- A small second test file section builds a **tiny fake table** (two regions, three countries) and runs the helpers on it, to prove the logic doesn't depend on the real data.

## 2. Settings (`settings.js`)
```js
export const DEFAULT_SETTINGS = { maxTries: 3, timer: true, count: null, region: null };
describeSettings(settings, poolSize, totalCountries)
```
*(Now `describeSettings(settings, poolSize, totalCountries = poolSize, { kind, round, total })`, and since M7 the line starts with the mode, e.g. `Find the country · Western Africa: 10 of 16 countries · 3 tries · timer on`.)*
- `normaliseSettings`: `region` is kept only if it is in `REGION_IDS`, otherwise `null`. Everything else as before.
- `poolSize` is how many countries the region has (main computes it with `countriesInRegion`). The countries part of the summary:
  - World, count `null`: `All 198 countries` (as today). World, count 20: `20 countries` (as today).
  - Region, all: `Western Africa: all 16 countries`.
  - Region with a smaller count: `Western Africa: 10 of 16 countries`. A count ≥ region size reads as `all`.
  - The region part uses `regionLabel`.
- Tests: `region` kept when valid; `'atlantis'`, `42`, `''`, `undefined` → `null`; old settings (no region) → `null`; every `describeSettings` case above; a count of 50 on a small region reads `all N countries`. Existing M5 tests keep passing.

## 3. Hints option (`find-country.js`)
- `createFindCountry(countries, { rng, limit, maxTries, hints = true })` and `restoreFindCountry(countries, data, { maxTries, hints = true })`. With `hints: false` the `hint` getter always returns `null`.
- Tests: `hints: false` → `hint` stays `null` on the last try; default unchanged; works through `restoreFindCountry`.

## 4. Region frame (`js/map/region-view.js`, pure)
```js
export const REGION_FRAMES = { /* id → [lon0, lat0, lon1, lat1] manual overrides, a few to start */ };
regionFrame(countries, regionId, projection)  // → [x0, y0, x1, y1] in map units, or null for World
```
*(As built: `regionFrame(countries, regionId, projection, frames = REGION_FRAMES)`, where `countries` are the region's own countries; `frameToBox` and `smallestSpan` are exported for the tests.)*
- Automatic frame: the union of each member country's **largest polygon** (not all of its polygons), so overseas parts (French Guiana, Réunion, the Canary Islands) don't stretch it.
- Handles the east–west wrap: finds the smallest circular span of longitudes holding all the boxes, so `micronesia-polynesia` (Kiribati, Tuvalu, Samoa, Tonga straddle ±180°) and `oceania` aren't framed as "the whole world". The result may sit outside ±W/2; `viewport.normalise` already wraps the centre.
- `REGION_FRAMES` wins when an id has an entry. Start with the likely trouble spots, and add more when the checklist finds a bad frame: `europe` and `eastern-europe` (Russia's largest polygon runs to the Pacific), `americas` and `north-central-america` (Alaska, Arctic islands), `oceania`. Ids not in the table are automatic. *(As built the table has `europe`, `eastern-europe`, `americas` and `north-central-america`; `oceania` frames well automatically across the antimeridian.)*
- Camera: `vp.fitBox(frame, w, h)`, as for revealed countries; `pad` stays at its default.
- Tests: Europe, Africa and Western Africa frames are smaller than the world; `micronesia-polynesia` and `oceania` frames are narrower than half the world width (wrap handled); a small region gives a valid box; World → `null`; a manual frame wins when present; every `REGION_FRAMES` key is in `REGION_IDS`.

## 5. Outside countries (`render.js`, CSS)
```js
setOutsideRegion(svg, idSet | null)   // null clears it
```
- Marks every country path **not** in the set with `data-outside` (a separate attribute, like `data-highlight`, so it doesn't fight `data-state`). Marks the matching microstate circles too and hides their rings (CSS `display: none`).
- CSS: `#map .countries path[data-outside] { fill: var(--outside); pointer-events: none; }`. The `hover` state never applies to them. Add `--outside` (a muted grey, clearly different from `--land`, `--correct` and `--missed`) to `css/theme.css` with the other country-state colours.
- The click path must also ignore outside countries (main checks the set; no try cost, no message, no state change).
- Territories/scenery are unchanged.
- Not wired until step 7.

## 6. Start card Region select (`game-panel.js`, markup, CSS)
```
▾ Options: Western Africa: 10 of 16 countries · 3 tries · timer on
  Region      [Western Africa (16)      ▾]
  Countries   [All] [50] [20] [10]
  Tries       [1] [2] [3] [4] [5]
  Timer       [On] [Off]
```
- The Region row goes **first** in the disclosure, as a labelled `<select>` built in JS from `regionOptions` (one source, like the other rows; the grouping is the exported, tested `regionChoices`). `World` is the first option (as built `World (198)`, value `''`); then an `optgroup` "Continents"; then one `optgroup` per continent with its regions.
- `showStart({ settings, totalCountries, regionOptions, onSettingsChange, … })`: sets the select from `settings.region`; a change updates the summary and calls `onSettingsChange`, as the other controls do. The summary uses `describeSettings` with the pool size.
- The intro line is unchanged ("Click each country as its name appears. 3 tries each."). *(Since M7 the intro follows the mode, and the mode tiles sit above the disclosure; Region is still its first row, with Difficulty (M7) next.)*
- The saved-game "Game in progress" line still describes the saved game; Options still applies to **New game** only.
- The card must still fit at 1280 × 720 when expanded. Keyboard: Tab to the select, arrows/typing to change it.

## 7. Wiring (`main.js`)
- **New game / Play:**
  - `pool = countriesInRegion(countries, settings.region)`.
  - `createFindCountry(pool, { rng, maxTries, limit: settings.count, hints: hasMixedSubregions(countries, settings.region) })`. The existing `limit` handling already caps at the pool size.
  - `settings = { ...prefs }` as now, so `region` is saved with the game.
- **Continue:** `settings = normaliseSettings(saved.settings)`; pass `hints` the same way. The saved `order` still wins over `count`. Rebuild the outside set and home view from `settings.region`. *(As built both paths go through `applyRegion(region, extraIds)`; Continue passes the saved order as `extraIds` so those countries stay clickable.)*
- **Outside set:** `setOutsideRegion(svg, new Set(pool ids))` when a game starts or continues; `setOutsideRegion(svg, null)` when the game is exited or the start card is shown with no game. After the game ends the grey stays on the end screen.
- **Home view:** keep `homeView` (the frame from `regionFrame`, or `vp.reset` for World). Use it when a game starts or continues and in `flyToDefaultView()`. Don't change the manual reset control. *(Now `homeBox` holds the frame and `homeView()` fits it (on a narrow screen, above the sheet, since M15); `flyToDefaultView()` is gone: the click games `fly(homeView())` after a correct answer and after Next.)*
- **Clicks:** a `countryclick` on an outside country is dropped before it reaches the game.
- **End screen:** `settingsLine: describeSettings(settings, pool.length, countries.length)` (now the `settingsLine()` helper, which also passes kind, round and total).
- Don't change prefs from a continued game, and don't change a game's settings from the start card (as in M5).

## 8. Debug and docs
- Debug panel "Settings" row now includes the region (it uses `describeSettings`).
- README: add region to the "Options" section (what it does, how outside countries behave, when the hint is hidden) and a short "Changing the regions" section pointing at the table in `js/regions.js`. Update the save-shape note to `{ maxTries, timer, count, region }`.
- `first-steps.md`: mark M6 done with its brief link, add an "M6 changes" note for any deviations, update the "v1 game" summary (Options now has Region) and remove "Regional games" from "Later".

## Known quirks (accepted)
- **Russia** counts as Europe (it is Eastern Europe in the data), so Asia has no Russia. The Europe frame is a manual box so the view isn't pulled across Siberia.
- **Overridden countries' hint:** Cyprus, Georgia, Armenia and Azerbaijan still hint "Western Asia" in a Europe or World game, because the hint is the UN subregion.
- Only sovereign or near-sovereign countries are playable, so Oceania's islands are mostly territories shown as scenery. That is why Micronesia & Polynesia has only 8 playable countries.
- Merged-region names (Middle & Southern Africa, North & Central America, Micronesia & Polynesia, Australasia & Melanesia) are our own groupings, not official UN names.

## Acceptance checklist
Checked in the built-in browser on the dev server (`localhost:8080`, `?seed=42&debug`), with synthetic `countryclick` events for speed. Results from the build session (2026-11-28):
- [x] The Options disclosure has a Region row first; the select lists World, Continents, then the regions grouped by continent, with counts; the summary line follows the choice; a reload keeps it.
- [x] Europe: status shows `N / 49`; outside countries are grey with no hover (`pointer-events: none`); clicking one gives no try cost and no message; Cyprus, Georgia, Armenia and Azerbaijan are playable, Turkey is grey.
- [x] The camera frames each region at game start and after each answer. Checked all 5 continents and all 17 regions **numerically** (every member country's largest polygon fits the 1280 × 720 view; only Russia sits outside the two Europe frames, by design) and **by eye** for Africa, Europe and Micronesia & Polynesia. Not every frame was looked at by eye: worth a quick look at Americas, Eastern Europe and North & Central America, which use manual boxes.
- [x] `micronesia-polynesia` and Oceania are framed across the antimeridian rather than zoomed out to the whole world; every polygon of Kiribati, Fiji, Tuvalu, Samoa and Tonga is inside the frame.
- [x] Western Africa with count 10: plays 10 of 16, ends at `x / 10`; same `?seed=42` + same settings gives the same 10 in the same order. Micronesia & Polynesia with count 50: plays all 8.
- [x] Hint: hidden on the last try in Caribbean and Western Asia (one subregion); shown in World, a continent, and Middle & Southern Africa; never with 1 try.
- [x] Microstates outside the region show no ring and can't be clicked (Seychelles and Mauritius in a Western Africa game); inside ones (Cape Verde) work as before.
- [x] Mid-game reload: Continue keeps the game's region, grey-out and framing even after the Options were changed on the start card (checked: Europe game, Options switched to World, Continue still Europe); New game uses the changed Options.
- [x] An M5-style save and prefs (no `region`) continue as World with no grey-out. A bad `region` value (`atlantis`) in the save and in the prefs falls back to World with no errors.
- [x] **Tweak test:** moved "Southern Africa" from Middle & Southern Africa to Eastern Africa in `js/regions.js` only; the dropdown (23 / 9), summary, grey-out and status all followed with no other edit. Reverted. (It also showed that one brief test hard-coded a region id; now rule-based.)
- [x] The end screen settings line shows the region; the grey stays; clicking a missed country still flies to it.
- [x] The manual reset control still goes to the whole world.
- [ ] Region select is usable by keyboard. It is a native `<select>` first in the Options, with a label bound to it (`label.htmlFor`); not yet driven with real key presses.
- [x] `node --test` passes (131 tests). No console errors.

## Suggested commit order
1. `regions.js` (table + helpers) + tests.
2. `settings.js`: `region` key, `describeSettings` + tests.
3. `find-country.js`: `hints` option + tests.
4. `region-view.js`: `regionFrame`, `REGION_FRAMES` + tests.
5. `render.js`/CSS/theme: `setOutsideRegion`, `--outside` (not wired).
6. Start card Region select.
7. Wire in `main.js`: pool, hints, outside set, home view, saves, Continue.
8. Debug readout, README, tick the checklist, mark M6 done in `first-steps.md`.

## Out of scope (later)
Previewing the region on the map behind the start card, clicking a region on the map to choose it, limiting pan/zoom to the region, per-region personal bests, the per-country countdown, review-missed round, flags, touch, other modes.
