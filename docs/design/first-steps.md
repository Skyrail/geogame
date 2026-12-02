# Geography Game: Design Spec & Milestones

The overall design and roadmap. Each milestone has its own build brief in `design/milestone-N.md`. Those briefs hold the implementation detail; this doc holds the decisions that span milestones.

## Goal
A browser game with a 2D map for learning the countries of the world. Later modes add capitals and languages.

## Constraints
- Vanilla JS (ES modules), CSS and HTML. **No CDNs or third-party code, and no npm packages at runtime.** The one exception is **dev-only**: `@playwright/test` (pinned) for the browser tests (M9). The site never imports from `node_modules`; a unit test checks.
- Node is used for one-off data scripts, unit tests (`node --test`, built-ins only, no install needed), the dev server (`node tools/serve.mjs`) and, with `npm install`, the Playwright specs (`npm run e2e`).
- Static site: runs from any static host. Needs a server because ES modules and `fetch` don't work over `file://`. No URL may start with `/` (the site runs under a sub-path on GitHub Pages; a unit test checks). `npm run build` makes the host-ready copy in `dist/` (M16).
- CI (M16): `.github/workflows/pages.yml` tests, builds and deploys to GitHub Pages using **GitHub's own `actions/*` only**. They're CI infrastructure, not part of the site, so the no-third-party-code rule isn't affected.
- Targets recent Chrome and Firefox only; the browser tests run Chromium only until an end-of-project cross-browser pass.
- Desktop first. Input uses Pointer Events and sits in its own modules (`input-mouse.js`, `input-touch.js`); M15 added touch and the small-screen layout.
- All assets (map data, flags) are vendored into the repo. Nothing is fetched from third parties at runtime.
- Atomic commits: one brief step = one commit.
- **Testing workflow (from M10):** each feature ships with specs in `e2e/`, and the brief's acceptance checklist marks which items they cover. The built-in browser is only for a quick look at new visuals and for debugging failing specs, not a full manual walk.

## Milestones
| # | Milestone | Status | Brief |
|---|---|---|---|
| 1 | Map data script + Equal Earth rendering of all 198 outlines | ✅ Done | `design/milestone-1.md` |
| 2 | Pan/zoom, horizontal wrap, hit-testing, microstate click areas, distance module, `?debug` readout | ✅ Done | `design/milestone-2.md`, `design/milestone-2-notes.md` |
| 3 | Start screen + "Find the country" loop: name prompt, 3 tries, km feedback, subregion hint, skip, green/red reveal, fly-to, found/missed counter | ✅ Done | `design/milestone-3.md` |
| 4 | Timer, saved progress with Continue / New game, pause menu, end-screen side panel with missed list | ✅ Done | `design/milestone-4.md` |
| 5 | Game settings on the start card: tries (1–5), timer on/off, short mode (10 / 20 / 50 countries); remembered between visits | ✅ Done | `design/milestone-5.md` |
| 6 | Regional games: 5 continents + 17 regions (small UN subregions merged), outside countries greyed out, camera framed on the region; region remembered and saved with the settings | ✅ Done | `design/milestone-6.md` |
| 7 | Second game mode, "Name the country": highlighted country, three difficulty levels (Easy 4 choices, Medium list of all countries, Hard typed with typo tolerance); mode tiles on the start card; shared round core | ✅ Done | `design/milestone-7.md`, `design/milestone-7-notes.md` |
| 8 | Flags: 198 vendored SVG flags; two new modes, "Name the flag" (click the country on a name-labelled map) and "Pick the flag"; "Flags beside answers" option in Find and Name; flags in the end screen's missed list | ✅ Done | `design/milestone-8.md`, `design/milestone-8-notes.md` |
| 9 | Automated browser tests: Playwright (dev-only, the one npm exception) driving Chromium against the static site; 48 deterministic specs for the start card, all four modes, save/Continue and the end screen; `npm run e2e` | ✅ Done | `design/milestone-9.md`, `design/milestone-9-notes.md` |
| 10 | Review round: from the end screen, replay the missed and "took more than one try" countries in the same mode and settings; Review again; new end-screen list; fixes Continue's choice pool in regional Easy games | ✅ Done | `design/milestone-10.md` |
| 11 | Personal bests per option set (New best! on the end screen, best on the start card), Stats panel (bests, last 20 games, most missed, reset), per-country record per mode, "Practise your weakest" games | ✅ Done | `design/milestone-11.md` |
| 12 | Capitals: two new modes, "Name the capital" (Easy / Medium / Hard) and "Find the capital" (click the country); vendored capital data with an overrides table; the capital's dot shown after the answer; six mode tiles | ✅ Done | `design/milestone-12.md` |
| 13 | Export / import: download everything (game, settings, stats) or just the saved game as a JSON file, and load it back from the Stats panel with a summary, Replace / Merge for stats, and the same validation as `localStorage` | ✅ Done | `design/milestone-13.md` |
| 14 | Timed rounds: an optional per-country countdown (Off / 10 / 20 / 30 / 60 s); time's up reveals the country as missed; pauses with the game, saved and resumed; separate bests per countdown | ✅ Done | `design/milestone-14.md` |
| 15 | Touch support (pinch, drag, tap in `js/map/input-touch.js`) and small-screen layout | ✅ Done | `design/milestone-15.md` |
| 16 | Packaging and hosting: `npm run build` → `dist/` with a versioned asset folder, `npm run release` (tests + full specs against `dist/` under `/geogame/` + zip), GitHub Pages workflow | ✅ Done | `design/milestone-16.md`, `design/milestone-16-notes.md` |
| 17 | More projections: Equal Earth (default), Mercator and Winkel Tripel, plus a centre country; chosen on the start card or from a map button mid-game; prefs only (not in saves or bests) | ✅ Done | `design/milestone-17.md`, `design/milestone-17-notes.md` |
| 18 | Name and flag extras: guessed countries named on the map, more alt names, "Match the flags" (seventh mode: drag flags onto the map), opt-in flag hint in Find with its own bests | ✅ Done | `design/milestone-18.md`, `design/milestone-18-notes.md` |
| 19 | Detailed map data: Natural Earth 1:10m everywhere, all islands kept, compact delta-encoded `countries.json` (≤ 2.5 MB) | ✅ Done | `design/milestone-19.md`, `design/milestone-19-notes.md` |
| 20 | GUI redesign: "Pick a topic" overlay (Countries, Flags, Capitals), setup dock with region preview on the map, one play dock for every mode, end-of-game side panel; light and dark themes (auto, toggle) and vendored fonts | ✅ Done | `design/milestone-20.md`, `design/milestone-20-notes.md` |
| 21 | Name the country in any order: an Order option ("You pick") where you click any country still to do and name it; Easy and Medium choices narrow as countries are done; own bests, no countdown | ✅ Done | `design/milestone-21.md`, `design/milestone-21-notes.md` |
| 22 | Explore: a fourth tile on Pick a topic; browse the map with names on, click a country for a card (flag, names, capital and dot, region, nearby); region, names and capital-dot toggles; Play {region} jumps into a game; nothing recorded | ✅ Done | `design/milestone-22.md`, `design/milestone-22-notes.md` |
| 23 | Hosting on Cloudflare (geo.30kft.co.uk, Worker static assets) with the terrain background; tiles built in CI from sources in R2, never in Git | 🚧 Workflows written; Cloudflare setup, first terrain build and cut-over pending | `design/milestone-23.md`, `design/milestone-23-notes.md` |
| 23 | Hosting on Cloudflare at geo.30kft.co.uk: Workers static assets, terrain sources and built tile bundles in R2 (not Git), terrain built and site deployed from GitHub Actions | Planned | `design/milestone-23.md` |

**M1 extras** (beyond its brief): dependencies and territories are drawn as non-interactive scenery, so the map looks complete. `tools/serve.mjs` replaces `python3 -m http.server`.

**M3 changes** (from its brief): revealed countries are red and stay red (not amber), with "Here is X". Colours live in `css/theme.css` as CSS variables (`?theme=name`).

**M4 changes** (from its brief):
- **Pause menu replaces the End game button.** A pause button sits above the zoom controls (or press Esc). It stops the timer and offers Resume, Save, Save and exit (start card with Continue), Exit (discards the game, two-click confirm) and End game and see results (two-click confirm).
- **Play again** goes back to the start card instead of starting a game straight away.
- A revealed save may hold `misses = maxTries` (the last miss reveals), so `restoreFindCountry` accepts that when the phase is `revealed`.
- A new game is saved as soon as it starts. The end-panel fly fits the country into the map area left of the panel. An ended-early game with no misses says "None." instead of "Perfect game!".

**M5 changes** (from its brief): built as briefed, with these small additions.
- `store.js` also exports `PREFS_KEY` (`geogame.v1.prefs`); the game save's key and version are untouched.
- `game-panel.js` exports `introText(maxTries)` (tested; `introText(mode, maxTries)` since M7), and the saved-game summary passed to `showStart` carries the saved game's own `timer` flag so the "Game in progress" line can leave out the time.
- The Options radio rows are built in JS from the option lists in `settings.js`, so the choices have one source.
- The debug panel has a "Settings" row (the current game's `describeSettings`, or "no game").
- Gotcha for testing: the `pagehide` handler re-saves the live game on reload, so clear `localStorage` from the page itself (not just before navigating) when you want a clean start card.

**M6 changes** (from its brief): built as briefed (8 commits, `49fc73f`…`42108fa`), with these deviations and additions.
- **Choices:** World (default), 5 continents and 17 regions, all from the `REGIONS` table in `js/regions.js` (the only place that names regions). Counts match the brief: Africa 55, Americas 35, Asia 45, Europe 49, Oceania 14; regions 6–18 countries each.
- **Helpers take an optional `table`** as their last argument (default: the real tables), so the tests can run them on a tiny fake table. `regionIds(table)` is exported next to `REGION_IDS`. `regionOptions` lists the 5 continents first, then the regions grouped by continent.
- **Tests are rule-based.** The brief's `hasMixedSubregions` test named `middle-southern-africa`, which failed the tweak test; it now checks the rule (mixed exactly when the choice spans several UN subregions; single-subregion regions are never mixed; continents always are).
- **Signatures:** `describeSettings(settings, poolSize, totalCountries = poolSize)` (M10 added a fourth `{ kind, round, total }` argument for reviews); `regionFrame(countries, regionId, projection, frames = REGION_FRAMES)` takes the region's countries, returns `null` for World, and also exports `frameToBox` and `smallestSpan`.
- **`REGION_FRAMES` starts with 4 manual boxes:** `europe`, `eastern-europe` (Russia's largest polygon runs to the Pacific), `americas` and `north-central-america` (Alaska, Arctic islands). Everything else, including `oceania` and `micronesia-polynesia` (wrap handled), is automatic. Russia is deliberately partly outside the two Europe frames.
- **Start card:** the Region select is built in JS (`regionChoices(opts, total)` in `game-panel.js`, exported and tested). World's option reads `World (198)`. The summary uses the chosen region's count from `regionOptions`, so the panel needs no country data.
- **Continue after a table tweak:** the saved game's own `order` ids stay clickable even if a region's membership has changed since the save.
- **Debug row:** no separate change. It already goes through `describeSettings`, so it showed the region from the wiring step.
- **Where the grey lives:** `resetBoard()` clears it, `applyRegion(region, extraIds)` in `main.js` sets the pool, grey-out, home frame and camera for New game and Continue.
- Small extra test: `setOutsideRegion` on a stand-in SVG (in `microstates.test.mjs`).
- Testing gotcha: the built-in browser pane throttles animation frames while it isn't redrawn, so read `viewBox` or zoom only after a screenshot has forced a frame.

**M6 summary** (what the brief asked for, as built):
- **Choices:** World (default), 5 continents (Africa, Americas, Asia, Europe, Oceania) and 17 regions. Regions are UN subregions, with any that had fewer than 6 countries merged into a neighbour (Middle & Southern Africa, North & Central America, Central & Southern Asia, Micronesia & Polynesia, Australasia & Melanesia).
- **One table:** regions, their continents and their names live in a single data table in `js/regions.js`, so they are easy to tweak. Ids are stable slugs; an unknown id in a save or prefs falls back to World.
- **Continent overrides:** Cyprus, Georgia, Armenia and Azerbaijan count as Europe for continent games but stay in the Western Asia region.
- **Outside countries** are greyed out and unclickable (no try cost). The camera frames the region at the start and after each answer.
- **Short mode** caps at the region size. The **hint** (a country's UN subregion) is hidden when all countries in the region share one subregion.
- `region` is a new key in `settings` (`null` = World), saved in prefs and in each game's save; no new save version.

**M7 changes** (from its brief): built as briefed (9 commits, `820ebc7`…`2c801fd`; tests 131 → 181), with these deviations and additions. The full list, the ticked acceptance checklist and testing notes are in `design/milestone-7-notes.md`.
- **Typo ties:** `Nigera` is one edit from both `Niger` (5 letters, 1 edit allowed) and `Nigeria`, which the brief's rule would call ambiguous while its own test expects `NGA`. Ties on distance now go to the name the text is *relatively* closest to (edits ÷ candidate length); a tie that survives that is still "Which one?".
- **`countryDistanceKm` is not a full vertex-by-segment scan** (Russia against all 198 took 1.2 s that way). It samples ≤ 250 vertices per country, finds the closest regions with dot products of unit vectors, then refines exactly around the 4 closest. It matched a brute-force reference exactly on every pair checked; `nearestCountries` for Russia takes about 20 ms.
- **`round.js` exports more than the brief listed:** `extendRound(round, extras)` (how a mode adds its answer methods without losing live getters), `round.correct()` (returns `{ type: 'correct', id }`), `round.miss()` (returned true when that revealed the country; since the M9 refactor `adfcbe7` it is `miss(id, km)` and returns the `wrong` result, with `revealed: true, targetId` on the last try), `round.isDone(id)`, and an `onAdvance` option (Name games make their Easy choices there).
- **Name panel docks top right** (class `gp-side`, 300 px) so it never covers the framed target or the `?debug` box; the camera frames the target in the map area left of it, like the end panel does.
- **Start card has a fixed width**, so it doesn't resize when the Difficulty line changes.
- **Wrong flash outside the region:** a guessed country outside the region has `data-outside` (grey), so one CSS rule lets `data-state="wrong"` win over it.
- **Typing guard:** the map key handler already skipped `input`/`select`/`textarea`; `isTypingTarget(el)` (exported from `input-mouse.js`, tested) now also covers contentEditable and is shared with the fly-cancel keys in `main.js` and the 1–4 keys in the panel.
- Medium: Up/Down skip tried rows; Enter in the filter box stops propagating (Enter also means Next elsewhere). Name-mode Skip leaves the tries dots as they are, like Find.
- Testing gotchas: in the built-in browser, screenshots can lag a beat behind a click, and the pause menu's "Exit" and "End game" confirm buttons revert after a couple of seconds (click twice in one batch).

**M7 summary** (what the brief asked for, as built):
- **Two modes**, picked with two tiles at the top of the start card: Find the country and Name the country. `settings = { mode, level, maxTries, timer, count, region }` (`mode` default `'find'`, `level` default `'medium'`, ignored in Find). A save or prefs without `mode` is a Find game; no new save version. Continue resumes the saved mode whatever tile is selected.
- **Name the country** highlights the country (new `--target` fill, thick outline, always-bold ring for microstates) and flies the camera to it with its neighbours; map clicks do nothing.
  - **Easy:** 4 buttons (keys 1–4): the answer plus 3 of its 6 nearest countries in the region's pool, same seed → same choices.
  - **Medium:** a filter box over a list of all 198 countries (not just the region's); substring match, accent- and case-insensitive, alt names count.
  - **Hard:** typed name, no suggestions. Normalised (case, accents, punctuation, `&`/`and`, `St`/`Saint`, leading "The"), alt names, Damerau–Levenshtein typos (0 / 1 / 2 edits for under 5 / 5–9 / 10+ letters, one clear winner only). Unknown or ambiguous text costs no try and stays in the box; repeating a wrong country is free.
- A wrong guess at any level costs a try, flashes the guessed country and says `That's Mali, 1,240 km away` (or `a neighbour`). The hint on the last try is `Starts with M`.
- **Alt names** live in `ALT_NAMES` in `js/names.js` (id → names), with `AMBIGUOUS` for `Congo`/`Korea`. `altNames` in `data/countries.json` stays empty and the data isn't rebuilt.
- **Shared round core** (`js/modes/round.js`) holds tries, log, reveal, skip, next, endEarly and saving; both modes sit on top of it.

**M8 changes** (from its brief): built as briefed (7 steps, `2da659e`…`06d47aa` plus the README), then two follow-ups (tests 181 → 244), with these deviations. The full list, the ticked acceptance checklist and testing notes are in `design/milestone-8-notes.md`.
- **Flag size cap is 300 KB** (the starter 150 KB was exceeded by sv, bo, af, ec and mx, which are detailed coats of arms). The 198 files total about 2.5 MB.
- **Licences were not checked file by file.** Wikimedia Commons was unreachable from the build environment, so `flags/CREDITS.md` records the source repo and pinned commit, its public-domain basis and a spot-check table (tw, ps, eh, va, xk). Kosovo's flag carries a caveat to recheck on Commons.
- **Pick the flag levels:** Easy = 4 flags (answer + 3 of its 6 nearest); Medium = 4 flags (answer + up to 3 lookalikes, topped up); Hard = 8 flags (answer + up to 4 lookalikes, topped up).
- **Options label column widened** so "Flags beside answers" fits on one line.
- The flag tiles were selectable between the settings commit and the wiring commit, so those commits aren't playable for flag modes.
- **Follow-up, bug:** a wrong guess on an already-found country (Name the country, Pick the flag) flashed it red and then cleared it to uncoloured; `flash()` now restores the colour it had (green or red).
- **Follow-up, change:** Name the flag was first built like Name the country (typed or picked answers, three levels, no map interaction). It is now played on the map: the flag is the question, the map carries country-name labels (`js/map/labels.js`), and you click the country, as in Find. No levels; a pre-change Name the flag save is dropped quietly.
- Testing gotcha: a saved game hides the **Play** button (Continue / New game show instead), so a scripted click on `#start-play` silently does nothing.

**M8 summary** (what the brief asked for, as built, with the follow-up changes):
- **Four modes**, picked with four tiles in a 2×2 grid at the top of the start card: Find the country, Name the country, Name the flag, Pick the flag. `mode` is `'find'`, `'name'`, `'flag-name'` or `'flag-pick'`; `settings = { mode, level, maxTries, timer, count, region, showFlags }` (`level` only matters in Name the country and Pick the flag). A save or prefs without `showFlags` gets `true`; no new save version.
- **Name the flag** is Find with a flag for the question: the panel shows the flag (true proportions), the map is overlaid with country names and the player clicks the country. Tries, km-out message, subregion hint, Skip, reveal and Next all work as in Find (it is `createFindCountry`). The map isn't highlighted or reframed. **Labels:** one `<text>` per country, constant 11 px on screen, clicks pass through to the country; where labels would overlap, the bigger country's name wins (greedy layout, re-run on every view change), so zooming in shows more; countries outside a regional game's region are unlabelled; labels are on only while a Name the flag game is live (later also Pick the flag and the capital modes, when Country names on map is On; see After M10 and M12).
- **Pick the flag** (`js/modes/flag-pick.js`, built on `round.js`): the country is highlighted as in Name the country and you pick its flag from 4 (Easy, Medium) or 8 (Hard, 4×2 grid) in a wide (440 px) panel; keys 1–4 / 1–8. Distractors come from nearby countries (Easy) and from `SIMILAR_GROUPS` lookalikes (Medium, Hard), topped up at random; same seed → same flags. A wrong pick dims and crosses out that flag and names its country.
- **Flags beside answers** (On by default; Find and Name only, plus the capital modes since M12): the guessed or revealed country's flag appears beside the answer message and in the end screen's missed list, never before the answer. Always on in the flag modes.
- **Assets:** `flags/<iso2>.svg` for all 198, vendored from hjnilsson/country-flags at a pinned commit by `tools/fetch-flags.mjs`; `flags/CREDITS.md` lists each file; `tools/check-flags.mjs` and `tests/flags-assets.test.mjs` validate them.
- **Accessibility:** the question flag has an empty alt with `role="img"` and label "Flag to identify"; answer flags read "Flag of X"; missed-list flags are decorative (the name follows); Pick the flag buttons are labelled "Flag N".

**M9 changes** (from its brief): built as briefed and committed as `992d0a0` (tests 244 → 251 unit, plus 48 Playwright specs), followed by the `adfcbe7` refactor (shared round logic across modes, duplicated code and tests trimmed). The full list, the ticked acceptance checklist and testing notes are in `design/milestone-9-notes.md`.
- **Playwright 1.65.1 is the one dev-only npm dependency** (exact pin, lock file committed). Specs are in `e2e/*.spec.mjs`, run with `npm run e2e` (`e2e:ui` for UI mode), against `node tools/serve.mjs 8080` (reused if already running). Chromium only, 1280 × 720, reduced motion, traces and screenshots kept on failure, `retries: 0`, no snapshot baselines, no `waitForTimeout`.
- **`window.__geogame`** (`?debug` only, frozen): `target()`, `choices()`, `settings()`, so specs know the right answer without touching game modules.
- **`tests/no-runtime-deps.test.mjs`** fails if the site references `node_modules`, a bare import or an external URL; **`tests/debug-hook.test.mjs`** covers the hook.
- **Brief corrections:** Difficulty shows for Name the country and Pick the flag only; Name the flag specs follow the click-the-map version (km-out message, subregion hint).
- The suite was first run against system Chrome in the cloud container (the device shell can't download Chromium), then on Aled's machine with Playwright's own Chromium after the refactor: all pass.
- **Bug found later (fixed in M10 step 1):** on Continue, Name the country and Pick the flag rebuild Easy choices from all 198 countries instead of the region's pool.

**After M10:** a **Country names on map** option (`showNames`, default On, flag modes only; the capital modes too since M12) turns the map's country-name labels on or off in Name the flag and Pick the flag. It is a settings key like `showFlags` (not part of the settings line, missing in a save = On), with its own row on the start card; Pick the flag now shows the labels when it is On. A small fix landed alongside (`91962e7`): a wrong guess on a country the pointer was over no longer leaves it stuck in the hover colour (`flash()` treats hover as no colour).

**After M15:** a refactor with no change in behaviour (`c64ac25`…`4454e91`).
- New shared helpers: `js/util.js` (`isObject`, `plural`, `formatKmNumber`), `triesText` and `kindTag` in `settings.js`, `js/ui/confirm.js` (`confirmable`, `CONFIRM_MS` = 3 s: the two-click confirm for the pause menu and Reset stats) and `js/map/click-suppressor.js` (swallows the click that ends a drag or pinch, for both input modules). `store.js` reads and writes through one pair of helpers.
- `geo/distance.js` exports `R`, `rad`, `isSplitEdge` and `inRing` (used by `nearby.js` and `render.js`); `render.js` exports `COUNTRY_ELS`, `countryIdAt` and `countryState`. `round.correct()` builds the `correct` result for every mode; `name-country.js` exports `validChoices`.
- `main.js`: `beginGame` starts New game, review and practice alike; `fly()`, `answerName()`, `revealAndSave()` and `loadJson` remove repeats.
- Removed as unused: `capitalAnswers` and `isCapitalAnswer` (`capitals.js`), `countdown.reset()`, and the `open` / `width` getters on the end panel and `width` on the game panel.
- Tests share `tests/helpers/data.mjs` (the data files) and `tests/helpers/util.mjs` (`near`, `roundTrip`, `fakeClock`). Now 387 unit tests, 184 Playwright specs.

**M17 changes** (from its brief): Equal Earth, Mercator and Winkel Tripel, and a centre (Greenwich or Pacific, the two seams that cut no played country), chosen on the start card or from a globe button; prefs only (`map` in `geogame.v1.prefs`, exported with them). `data/countries.json` rings are now whole (longitudes run past ±180°, Russia to 190°), stitched by `tools/stitch.mjs` and cut at the real seam at draw time by `js/map/seam.js`. The projection and centre are selects, not radios or a country picker. Details in `design/milestone-17-notes.md`.

**M20 changes** (from its brief): the start card is gone. **Pick a topic** (`js/ui/topic-overlay.js`: Countries, Flags, Capitals, each with its best and a saved-game strip with Continue / New game) → **setup dock** (`js/ui/setup-dock.js`: the topic's ways to play, a short list of settings rows that each open a menu, Play and Practise; the chosen region is previewed on the map) → **play dock** (`#game-panel`, one dock at the bottom for every mode, with a progress bar from `js/progress.js`) → **end panel** (right-hand, with the score, three stat boxes and chips). The topic table is `TOPICS` / `topicOf` in `js/settings.js`; settings keys, modes, saves, bests and exports are unchanged. Projection and Centre are only in the globe popover. A **theme** pref (`'auto'` | `'light'` | `'dark'`, key `theme` in `geogame.v1.prefs`, written only when not `'auto'`, exported and imported with the other prefs) switches the two full token blocks in `css/theme.css`; `js/theme.js` and a tiny inline script in `index.html` apply it before first paint, `?theme=` still wins. Space Grotesk and Inter are vendored in `fonts/` (≤ 150 KB, OFL; `tools/fetch-fonts.mjs`). Details, measurements and changed specs in `design/milestone-20-notes.md`.

**M19 changes** (from its brief): Natural Earth 1:10m with every island kept (Maldives 1 → 176 polygons, Kiribati 4 → 35, Marshall Islands 1 → 22), a compact `version: 2` data file read through `decodeMap`, new 1:10m features merged (Baikonur, the Cyprus bases and buffer zone, Guantanamo) or drawn as scenery, tolerance 0.008° to hold render times, `TOUCH_KM` 5 → 2. Details, timings and changed tests in `design/milestone-19-notes.md`.

**Terrain branch (experiment):** Equal Earth was dropped (Winkel Tripel is the default, Mercator the other) and a Terrain background was added (`js/map/tiles.js`, `terrain.js`, `terrain-layer.js`, `tools/build-terrain.mjs`; see `development.md`).

**M23 changes** (from its brief): the site is hosted by Cloudflare (a Worker `geogame` with static assets only, `wrangler.jsonc`) instead of GitHub Pages. The terrain tiles are no longer in the code's versioned folder: `build-site.mjs` puts them in `dist/terrain/<terrain-version>/`, writes `<meta name="geogame-terrain">` into `index.html` (read by `terrainBase()` in `js/map/terrain.js`, which falls back to `../../terrain/`) and a `_headers` file (code and tiles `immutable` for a year; `index.html` revalidates). `terrain/` is git-ignored. Three workflows: `terrain-sources.yml` (NASA JPEGs to R2, checked against `tools/terrain-sources.json`), `terrain-build.yml` (tiles built in CI, one tar in R2, `terrain.version` committed) and `deploy.yml` (tests, build with the pinned bundle, `wrangler deploy`). Details in `design/milestone-23-notes.md`.

**M22 changes** (from its brief): a fourth tile on Pick a topic, **Explore** (not a mode and not in `TOPICS`). It opens onto the map with names on and nothing covering it: a Back chip, an options button among the map buttons (a small menu with Region, Country names and Capital dots), and a bottom pane (`js/ui/explore-dock.js`) that holds only the country card. Clicking a country opens its card (`exploreCard` in `js/explore.js`: flag, name, also called, capital with its dot, region line, up to 4 nearby); **Play {region}** sets the game Region and returns to Pick a topic. Explore's own options are `explore: { region, names, capitals }` in `geogame.v1.prefs` (written only when not the defaults, exported and imported with the other prefs; no new version). `render.js` gains `setCapitalMarkers` (a plain dot for every capital). Nothing is recorded in saves, stats or bests. Details in `design/milestone-22-notes.md`.

**M21 changes** (from its brief): Name the country gets an **Order** setting, `anyOrder` (default Off; only meaningful in `name`, see `isAnyOrder` in `settings.js`): with **You pick** the player clicks any country still to do and names it. The player-chosen core of Match the flags moved to `js/modes/pick-round.js` (selected id, per-country tries, resolve-at-once, `endEarly`, save validation); `flag-match.js` keeps its tray on top and `name-country.js` has an `anyOrder` path on it, with Medium's list and Easy's buttons narrowing to countries still to do. `hasCountdown` takes the settings (no countdown in Match the flags or any-order games); the `ao` best-key segment gives any-order games their own bests; no new save version (`anyOrder` defaults to Off; an any-order save has `{ order, log, misses, selected, tried, choices }`). `__geogame.select(id)` is a debug hook. Details in `design/milestone-21-notes.md`.

**M18 changes** (from its brief): more alt names (no endonyms); wrong guesses named on the map in Name the country and Name the capital (`setGuessLabels`, always shown); an opt-in Find flag hint (`flagHint`, its own bests `|fh`); and a seventh mode, **Match the flags** (`js/modes/flag-match.js`, `js/ui/flag-tray.js`): a tray of flags dragged (or selected, then clicked) onto the map, each flag with its own tries. Pick the flag no longer gives a first-letter hint. Match the flags has its own small core instead of changing `round.js`. Details in `design/milestone-18-notes.md`.

**M16 changes** (from its brief): packaging and hosting, built in the brief's seven steps (commits `7084d8b`, `0df5007`, `9aab0e6`, `dae0604`, `e295dee`, `7a065a9`, then the docs). Details and the ticked checklist are in `design/milestone-16-notes.md`.
- `npm run build` (`tools/build-site.mjs`) → `dist/`: `index.html` (tags pointed at `<version>/`), `version.txt`, and `css/`, `js/`, `data/`, `flags/` under `dist/<version>/`. Data and flag URLs resolve against the module, so they follow the code. The version (short hash, `-dirty`) shows in `?debug`.
- `tools/serve.mjs` gained `--root` and `--base`; `npm run e2e:dist` (`E2E_DIST=1`) runs every spec against `dist/` at `localhost:8081/geogame/`. Specs open `./?seed=…` and load the country list next to `js/`.
- `npm run release`: unit tests → build → dist specs → `release/geogame-<version>.zip` (`tools/zip.mjs`, a zip writer on `node:zlib`).
- `.github/workflows/pages.yml` deploys `dist/` to Pages after the unit tests and dist specs pass. Not run for real yet: the repo has no remote.
- Tests: 410 unit, 185 Playwright specs (130 + 55 touch), passing against the source and against `dist/`.

**M15 changes** (from its brief): touch support, built in the brief's four steps (commits `f17dad2`, `6fee372`, `ec4967c`, then the docs). Details, the decisions and a manual device checklist are in `design/milestone-15-notes.md`.
- Gestures: `js/map/input-touch.js` (one-finger pan, two-finger pinch about the midpoint, a gesture never ends in an answer) over the pure `js/map/gesture.js`; the mouse module is mouse and pen only and touch never shows hover.
- Touch targets: 44 px buttons and 16 px microstate rings on a coarse pointer, `touch-action: manipulation`, `100dvh`, no overscroll.
- Layout: a narrow screen (≤ 700 px, or an upright tablet) gets bottom sheets for the game and end panels, full-width scrolling cards and the buttons above the sheet (`--sheet-h`); short screens are compacted. The camera frames things in the part of the map a panel leaves free (`viewport.fitClear`, `layout.coverInset`).
- A second Playwright project, `touch`, runs `e2e/touch-*.spec.mjs`.
- Tests: 389 unit, 184 Playwright specs (129 + 55 touch).

**M14 changes** (from its brief): timed rounds, built in the brief's four steps (commits `7048c3a`, `63c1317`, `2bf155c`, then the docs). Details and the ticked checklist are in `design/milestone-14-notes.md`.
- `settings.countdown` (0 Off, 10, 20, 30, 60 s; bad values are Off), a **Time per country** row after Timer, `describeSettings` adds `· 20 s per country` only when on. `bestKey` adds a `t20`-style segment only when on, so timed bests are separate and old keys are unchanged.
- `js/countdown.js` (pure, injectable clock) and `round.timeout()` (reveals as missed with `reason: 'timeout'`, tries at least 1). A time-out is an ordinary `missed`: no new outcome, no change to stats, review or practice.
- `main.js` runs the countdown by the timer's rule, one country at a time; expiry reveals through the usual path (`Time's up! It's Kenya`). The save gains optional `countdownMs`; `__geogame.countdown()` is the debug hook.
- Tests: 369 unit, 128 Playwright specs (the countdown specs use Playwright's fake clock).

**M13 changes** (from its brief): export and import, built in the brief's four steps (commits `b4a112a`, `832b4ea`, `52f1612`, then the docs). Details and the ticked checklist are in `design/milestone-13-notes.md`.
- `js/transfer.js` (pure): `buildExport`, `exportFileName`, `parseImport` (per-part validation, `canRestore` dry run for the game), `mergeStats`, `describeGame`, `describeImport`. `store.js` gains `normaliseSave` (the save checks, shared with `loadGame`), `readExportParts` and `applyImport` (all or nothing); `js/ui/download.js` makes the file download.
- **Stats panel:** a **Your data** section (Export everything, Export saved game, Import…) and a summary card with Merge / Replace and Replace saved game / Keep my saved game. The start card's Stats button is now always shown.
- No new `localStorage` keys; game, prefs and stats versions unchanged; the export file has its own `v: 1`.
- Tests: 344 unit, 111 Playwright specs.

**M12 changes** (from its brief): capitals, built in the brief's eight steps (commits `bd5d132`, `49cb14b`, `5300646`, `44f568b`, `c104f28`, `dbf7b94`, `5dc66f0`, then the docs). Details, the capital rulings and the ticked checklist are in `design/milestone-12-notes.md`.
- Two modes, `'capital-name'` and `'capital-find'`; six tiles in a 2 × 3 grid (shorter blurbs and a tighter card so Options still fit 1280 × 720). `LEVEL_MODES += 'capital-name'`; `LABEL_MODES` (flag and capital modes) turns the map labels on; Flags beside answers and Country names on map rows cover both capital modes.
- `data/capitals.json` + `tools/build-capitals.mjs` + `tools/capital-overrides.mjs`; `js/capitals.js` (pure) turns capitals into stand-ins that go through `matchCountry` / `filterCountries`.
- `name-country.js` takes an optional `answer` source, so Name the capital is Name's game; Find the capital is Find's game with a capital prompt. `setCapitalMarker` / `updateCapitalMarkers` draw the dot.
- Stats, bests, review, practice and saves work through the existing paths (per-mode keys; Most missed shows capital names).
- Tests: 313 unit, 97 Playwright specs.

**M11 changes** (from its brief): bests, history and practice, built in the brief's six steps (commits `de3dfa1`, `5056f2b`, `f811073`, `69041d4`, `fb8ac9c`, then the debug button and docs). The ticked checklist is in `design/milestone-11-notes.md`.
- `js/stats.js` (pure) and `loadStats`/`saveStats`/`clearStats` in `store.js`, key `geogame.v1.stats`: `{ v, bests, history (20, newest first), countries: { mode: { id: [seen, missed, shaky] } } }`. Recorded once per game in `showEnd()`.
- **End screen:** `#ep-badge` (New best!) beside the title, and a Best row. **Start card:** `#start-best`, `#start-practice`, `#start-stats`.
- **Practice** is a third `kind` of fixed-set game (`startFixedSet` in `main.js`, shared with Review; since the post-M15 refactor both go through `beginGame`, which New game uses too); the save's `kind` enum grows to `'game' | 'review' | 'practice'`.
- **Stats panel** (`js/ui/stats-panel.js`, `#stats-overlay`): bests, recent games with badges, most missed per mode, two-click reset.
- Tests: 285 unit, 79 Playwright specs.

**M10 changes** (from its brief): the review round, built in the brief's six steps (commits `6d7b2b0`, `354049b`, `ac61cc3`, `b2ba0a7`, then wiring and specs). Details and the ticked checklist are in `design/milestone-10-notes.md`.
- **Continue** keeps the region's choice pool (the M9 bug).
- `round.js`: `reviewIds(results)` (missed + shaky, in play order) and an `only` option on `newRoundData`; the save has optional `kind` (`'game'` | `'review'`) and `round`, with no new save version.
- **End screen:** a "Took more than one try" list (only when tries > 1) and **Review N countries** / **Review again (N countries)**; titles **Review done!** / **Review ended**; settings line prefix `Review ·` / `Review 2 ·`.
- `game-panel.js` gets `show()`: a review starts from the end screen, so nothing else un-hides the game panel.
- Tests: 259 unit, 59 Playwright specs (`e2e/review.spec.mjs` is new; `end-screen.spec.mjs` finds lists by heading).

## Game summary: v1 "Find the country" (named → click), plus M7 "Name the country", M8 flag modes, M10 review, M11 stats, M12 capitals, M13 export / import, M14 timed rounds, M15 touch and M16 hosting
- A start screen opens the game. Six **mode tiles** at the top choose Find the country, Name the country (M7), Name the flag or Pick the flag (M8), Name the capital or Find the capital (M12); see the M7, M8 and M12 summaries. A collapsed **Options** section on the card sets **difficulty** (Name the country, Pick the flag and Name the capital: Easy / Medium / Hard), **flags beside answers** (Find, Name and the capital modes), **country names on map** (the flag and capital modes), **region** (World / a continent / a region), **countries** (All / 50 / 20 / 10), **tries** (1–5), **timer** (on/off) and **time per country** (Off / 10 / 20 / 30 / 60 s, M14); choices are remembered, and each game keeps its own. Everything below describes Find unless it says otherwise (Name the flag plays the same way, with a flag as the question and a labelled map).
- The map is blank: outlines only, no labels (except in the flag and capital modes, where Country names on map is On by default), **no hover tooltips** (they would give the answer away).
- The game shows a country's name, and the player clicks it.
- Only clicks on a country cost a try. Ocean clicks, clicks on already-coloured countries and clicks on greyed-out countries outside the chosen region are ignored.
- **Correct:** the country is filled green, and the next name appears.
- **Wrong:** the clicked country flashes red, with "X km out".
  - Distance runs from the click point to the **nearest border** of the correct country.
- On the **last** try (after the 2nd miss with the default 3), a hint shows the country's UN subregion (e.g. "Western Africa"). With 1 try there is no hint, and none in a region whose countries all share one subregion.
- After the last try (or **Skip**, or when the time per country runs out), the country is revealed (red, stays red), the camera flies to it, and it's counted as missed. **Next** moves on, and the camera flies back to the home view (as it does after a correct click).
- Countries come in a random order (`?seed=N` for a fixed order when testing). Short mode takes the first N of that shuffle (capped at the region's size).
- Status line: `87 / 198 found · 4 missed · 12:34` (no time when the timer is off). The timer runs only while answering.
- Progress is saved in `localStorage` automatically, with the game's settings; after a reload the start card offers Continue or New game (naming the saved mode).
- **Pause** (button by the map controls, or Esc) opens Resume / Save / Save and exit / Exit / End game.
- An end-screen side panel shows the game's settings (mode, level for Name the country, Pick the flag and Name the capital, region), time (unless the timer is off), found, accuracy, first-try count and the missed countries (each with its flag in the flag modes, or in Find, Name and the capital modes when Flags beside answers is On). Clicking one flies to it and outlines it.
- **Review round (M10):** the end screen also lists countries found only after a wrong try and offers **Review N countries**, a short game of just the missed and shaky ones with the same settings. **Review again** repeats it until it's clean. Reviews are saved and continued like a game and never set a best.
- **Bests, stats and practice (M11):** a personal best per set of options (mode, level, region, count, tries and, since M14, the time per country; not the timer) shows as **New best!** on the end screen and as a line on the start card. A **Stats** panel on the start card lists bests, the last 20 games and the most-missed countries per mode, with a two-click **Reset stats**. **Practise your weakest N** starts a fixed-set game of the countries missed most in the selected mode and region. Stats live in their own `localStorage` key, `geogame.v1.stats`.
- **Export / import (M13):** the Stats panel's **Your data** section downloads everything or just the saved game as a JSON file, and loads one back.

## Country list
- **198** = 193 UN members + Vatican City + Palestine + Taiwan + Kosovo + Western Sahara.
- Merges: Somaliland → Somalia, Northern Cyprus → Cyprus. Overseas parts stay with their parent (e.g. French Guiana is part of France).
- All other features (dependencies, territories) are decorative scenery and can't be clicked.
- The allowlist and name overrides live in `tools/country-list.mjs`.

## Map
- **Data:** Natural Earth 1:10m admin-0 (public domain), since M19.
  - `tools/build-map.mjs` thins the outlines (0.008°, every island kept) and writes `data/countries.json` (version 2: flat delta-encoded rings in thousandths of a degree, ≈ 1.4 MB; `js/map/data.js` decodes it), which is committed. The build fails over 2.5 MB or on a source feature it doesn't know.
  - Each country has `{ id (ISO A3), iso2, name, altNames[], subregion, polygons }`, with polygons as a lon/lat MultiPolygon. There's also a separate `territories` list. `altNames` is empty for every country: alternative names live in `ALT_NAMES` in `js/names.js` (M7).
- **Projection:** Equal Earth. Every projection shares one interface, so more can be added later:
  `{ name, project([lon, lat]) → [x, y], invert([x, y]) → [lon, lat] }`
- **Rendering:** SVG, one `<path data-id>` per country. Coordinates are projected at load, so changing projection means re-rendering.
  - Country state (`hover`, `correct`, `wrong`, `missed`) is set with `setCountryState(svg, id, state)` and read back with `countryState(svg, id)`. It updates every element sharing that `data-id`.
  - `setCountryHighlight(svg, id)` outlines one country (end-screen picks) with a separate `data-highlight` attribute.
  - `setOutsideRegion(svg, idSet | null)` greys out everything not in the set with a separate `data-outside` attribute (M6).
  - `setCountryTarget(svg, id | null)` marks the country being asked in Name the country and Pick the flag with `data-target` (M7): `--target` fill, thick outline, and a microstate's ring stays bold at every zoom.
  - **Labels** (M8, `js/map/labels.js`): `renderLabels` adds a name `<text>` per country to each world copy; `setLabelsActive` turns the overlay on or off, `setLabelsOutside` limits it to a region, `updateLabels` re-lays it out on every view change (`layoutLabels` is the pure part: constant on-screen size, biggest country wins an overlap). `labelAnchors` in `render.js` gives each country's anchor (the centroid of its largest ring, or the point farthest inside it when the centroid falls outside, as for Vietnam) and size.
- **Pan/zoom:** done through the SVG `viewBox`, with the view maths in a pure, tested module.
  - Wheel zoom towards the cursor, drag to pan, `+`/`−`/reset buttons and keys (ignored while typing in a text box).
  - Zoom range 1×–40×. Strokes stay the same width at every zoom (`vector-effect: non-scaling-stroke`).
  - Animated fly-to (M3) for revealing a country; cancelled by any user input.
- **Wrap:** the map wraps east–west without end (3 copies of the world). Vertical pan is clamped.
- **Microstates:** chosen automatically by projected size.
  - Each gets a circular click area of constant screen size (10 px; 16 px on a touch screen, M15), with a faint ring at low zoom.
  - The ring fades out and stops taking clicks once the real outline is big enough to click.
- **Hit-testing:** a click gives `{ id, lonLat }` through a `countryclick` event (the click that ends a drag or pinch is swallowed by `click-suppressor.js`).
  - `lonLat` comes from `invert()`, after wrapping x into the middle copy.
  - Ocean clicks give `id: null`.
- **Distance:** haversine great-circle distance to the nearest border segment, or 0 when the click is inside. The artificial ±180° split edges are ignored (`isSplitEdge`). `js/geo/nearby.js` (M7) adds border-to-border distance between two countries (`countryDistanceKm`) and `nearestCountries`.

## Game modes
Modes are pure logic (no DOM): they take input and return result objects, and the shell turns results into map colours and UI text. This keeps each mode testable in Node and the map and shell reusable. The shared part (tries, log, reveal, skip, next, endEarly, toJSON) is `js/modes/round.js` (M7); a mode adds how an answer is given. Shape (first used by `find-country.js` in M3):
`{ current, phase, stats, results, triesLeft, maxTries, misses, hint, endedEarly, skip(), timeout(), next(), endEarly(), toJSON(), isComplete() }` (`timeout()` since M14), plus `click(id, lonLat)` in Find and Name the flag, `pick(id)` / `guessText(str)` / `choices` / `tried` in Name, and `pick(id)` / `choices` / `tried` in Pick the flag (`choices` is `[{ id }]`; the shell turns ids into flag URLs).

| Mode | Map | Input | When |
|---|---|---|---|
| Find the country | Blank | Click | v1 ✅ |
| Name the country | Country highlighted | Easy: pick from 4 nearby. Medium: pick from a list of all countries. Hard: type it (alt names, typo tolerance) | M7 ✅ |
| Name the flag | Country names overlaid; a flag is the question | Click the country that has the flag | M8 ✅ |
| Pick the flag | Country highlighted | Pick its flag: Easy 4 nearby, Medium 4 with lookalikes, Hard 8 | M8 ✅ |
| Name the capital | Country highlighted; its dot after the answer | Easy 4 nearby capitals, Medium list of all capitals, Hard typed (also names, typo tolerance) | M12 ✅ |
| Find the capital | A capital is named; its dot after the answer | Click the country | M12 ✅ |

## Flags (M8)
- **Source:** SVGs from hjnilsson/country-flags (itself sourced from Wikimedia Commons), pinned to a commit in `tools/fetch-flags.mjs`. `node tools/fetch-flags.mjs` re-fetches them (with `NODE_USE_ENV_PROXY=1` behind a proxy); `node tools/check-flags.mjs` validates them (an `<svg>` with a viewBox or size, no scripts, no external links, under 300 KB each, all listed in `CREDITS.md`, no strays).
- **True proportions** are kept, because proportion is a real clue (e.g. Nepal, Qatar). Cropped icon sets aren't used.
- Stored as `flags/<iso2>.svg` (about 2.5 MB for 198). `flags/CREDITS.md` lists each file's source and licence basis, plus spot-checks for the sensitive cases (tw, ps, eh, va, xk; Kosovo has a caveat).
- **Lookalikes:** `SIMILAR_GROUPS` in `js/flags.js` (Romania/Chad/Andorra, Indonesia/Monaco/Poland, the Nordic crosses, …) feeds Pick the flag's Medium and Hard distractors.
- No emoji flags, because they don't display on Windows.

## File layout
```
index.html
package.json, package-lock.json    // dev-only: @playwright/test, scripts (M9); build, e2e:dist, zip, release (M16)
playwright.config.mjs              // chromium, 1280×720, reduced motion, webServer on 8080 (M9); touch project (M15); E2E_DIST: dist/ at 8081/geogame/ (M16)
css/theme.css                      // light and dark colour tokens, ?theme= overrides (M3, M20)
css/fonts.css, fonts/              // @font-face for the vendored Space Grotesk and Inter, OFL.txt, CREDITS.md (M20); tools/fetch-fonts.mjs
css/main.css                       // the map, the controls, the dialogs' base rules
css/ui.css                         // M20: buttons, topic overlay, docks, menus, end panel, phone and landscape layouts
js/theme.js, js/theme-pref.js      // M20: apply and toggle the theme; the pure choice (auto / light / dark)
js/setup-rows.js, js/progress.js   // M20, pure: the dock's rows and summaries; the progress bar's segments
js/ui/topic-overlay.js, js/ui/setup-dock.js // M20: Pick a topic, the setup dock and its menus
js/main.js                         // app shell, wiring, mode dispatch
js/util.js                         // isObject, plural, formatKmNumber
js/debug.js                        // ?debug readout (M2), window.__geogame read hook (M9)
js/rng.js                          // seeded PRNG (M3)
js/timer.js                        // pausable timer, formatTime (M4)
js/countdown.js                    // pure pausable per-country countdown (M14)
js/store.js                        // localStorage wrapper: game save (M4), remembered prefs (M5), stats (M11)
js/stats.js                        // pure: bests, history, per-country record, weakest (M11)
js/transfer.js                     // pure: export file, import parsing and checks, mergeStats (M13)
js/ui/download.js                  // Blob + <a download> (M13)
js/ui/stats-panel.js               // the Stats panel (M11)
js/settings.js                     // game settings: defaults, validation, summary text, triesText, kindTag (M5, region in M6, mode and level in M7, flag modes and showFlags in M8, showNames after M10, capital modes in M12, countdown in M14)
js/regions.js                      // region table (continents, regions, overrides) + helpers (M6)
js/names.js                        // ALT_NAMES, AMBIGUOUS, normaliseName, matchCountry, filterCountries (M7)
js/flags.js                        // flagUrl, SIMILAR_GROUPS, similarFlags (M8)
js/map/render.js                   // SVG build, wrap copies, microstates, setCountryState, countryState, countryIdAt, setCountryHighlight, setOutsideRegion, setCountryTarget, labelAnchors, countryBox, capital dot (M12)
js/map/labels.js                   // country-name overlay: layoutLabels (pure), renderLabels, updateLabels, setLabelsActive, setLabelsOutside (M8)
js/map/viewport.js                 // pure pan/zoom maths, fitBox, lerpView
js/map/fly-to.js                   // animated camera move (M3)
js/map/region-view.js              // region frame box, wrap-aware, manual frames (M6)
js/map/input-mouse.js              // mouse/wheel/keys → viewport (mouse and pen only), isTypingTarget
js/map/input-touch.js              // one-finger pan, two-finger pinch, touch only (M15)
js/map/click-suppressor.js         // swallows the click that ends a drag or pinch (both input modules)
js/map/gesture.js                  // pure pinch maths and the tap slop (M15)
js/layout.js                       // narrow-screen query, panel insets for the camera, --sheet-h (M15)
js/map/hit-test.js                 // event → { id, lonLat }
js/map/projections/mercator.js, winkel-tripel.js // M17 (equal-earth.js was removed with the terrain work: Winkel Tripel is the default)
js/map/projections/index.js        // PROJECTIONS, centred(projection, lon0), CENTRES (M17)
js/map/seam.js                     // pure: cut whole rings at the map's seam (M17)
js/map/data.js                     // pure: encode / decode the version-2 map file (M19)
js/map-prefs.js                    // projection and centre prefs: normalise, labels (M17)
js/ui/map-menu.js                  // shared Map controls, the globe button and popover (M17)
tools/stitch.mjs                   // sews the ±180° cuts back together for build-map (M17)
js/geo/distance.js                 // haversine, point-in-polygon (inRing), distance to border, R, rad, isSplitEdge
js/geo/nearby.js                   // country-to-country distance, nearest countries (M7)
js/modes/round.js                  // shared round core (M7)
js/modes/find-country.js           // M3, pure, built on round.js (also drives Name the flag and Find the capital)
js/modes/name-country.js           // M7, pure, three levels (also drives Name the capital, M12; the any-order path is M21)
js/modes/flag-pick.js              // M8, pure, built on round.js
js/modes/flag-match.js             // M18, pure: Match the flags (the tray on top of pick-round.js since M21)
js/explore.js                      // M22, pure: the country card, Explore's prefs
js/ui/explore-dock.js              // M22: the explore dock, its menus and the card
js/modes/pick-round.js             // M21, pure: the player-chosen round core (selected country, per-country tries, resolve at once), shared by Match the flags and Name the country in any order
js/ui/flag-tray.js                 // M18: the tray, drag ghost, tap and keyboard, drop resolution
js/ui/game-panel.js                // the play dock: prompt, progress, answer controls (M7), flag question and flag grid (M8), countdown bar (M14); the pure helpers (best line, region choices, messages). The start card moved out in M20
js/ui/flag-img.js                  // flag <img> props and builders, preloading (M8)
js/ui/pause-menu.js                // pause button + menu (M4)
js/ui/confirm.js                   // two-click confirm: confirmable, CONFIRM_MS (pause menu, Reset stats)
js/ui/end-panel.js                 // end-screen side panel (M4), missed-list flags (M8), review lists (M10), New best! (M11)
data/countries.json                // generated, committed
data/capitals.json                 // generated from Natural Earth + hand rulings, committed (M12)
js/capitals.js                     // pure: capital names, accepted answers, matcher stand-ins (M12)
tools/build-capitals.mjs, tools/capital-overrides.mjs // M12
flags/<iso2>.svg, flags/CREDITS.md // M8
tools/build-map.mjs, tools/country-list.mjs, tools/serve.mjs // serve: --root, --base (M16)
tools/build-site.mjs, tools/zip.mjs // npm run build → dist/, the release zip (M16)
.github/workflows/pages.yml        // test, build, deploy to GitHub Pages (M16)
dist/, release/                    // build output, git-ignored (M16)
tools/fetch-flags.mjs, tools/check-flags.mjs // M8
tools/source/                      // raw Natural Earth download, git-ignored
tests/*.test.mjs                   // unit tests (node --test), incl. no-runtime-deps and debug-hook (M9)
tests/helpers/fake-dom.mjs, tests/helpers/data.mjs, tests/helpers/util.mjs // stand-in DOM; the data files; near, roundTrip, fakeClock
e2e/*.spec.mjs, e2e/helpers.mjs    // Playwright specs, npm run e2e (M9)
```

## Later (v2+)
- ✅ **Game settings:** tries, timer on/off and short mode are M5 (`design/milestone-5.md`); regional games are M6 (`design/milestone-6.md`).
- **Region extras** (after M6): preview the region on the map behind the start card, pick a region by clicking the map, limit pan/zoom to the region. (Per-region personal bests came with M11: the region is part of each best's key.)
- ✅ **Name the country extras** (after M7): done in M18 (guessed names on the map, more alternative names).
- **Flag extras** (after M8; the "match all" round and the Find flag hint are M18): tuning `SIMILAR_GROUPS` from play data, smarter label placement (shorter names for long ones; anchors that stay inside concave countries are done, `d49659d`) and a labels toggle for other modes (Country names on map, after M10, covers the flag and capital modes).
- **Test extras** (after M9): visual snapshot baselines, Firefox/WebKit projects (the end-of-project cross-browser pass), CI, accessibility scanning.
- **More projections** beyond M17's three (Natural Earth was considered and dropped), a rotatable globe, latitude centring and separate bests per projection.
- ✅ **More detailed map data:** done in M19 (Natural Earth 1:10m, every island kept). Still open: level-of-detail switching by zoom, which would bring the projection and centre switches back to the 1:50m times.
- ✅ **Explore mode:** done in M22 (`design/milestone-22.md`).
- Languages.
