# Geography Game

A browser game for learning the countries of the world. Vanilla JS, CSS and HTML; no dependencies; runs as a static site.

## Run

ES modules and `fetch` don't work over `file://`, so serve the folder with the bundled Node server (built-ins only):

```
node tools/serve.mjs        # or: node tools/serve.mjs 3000
```

Then open http://localhost:8000/. Any other static server works too.

## Play

Pick a topic (**Countries**, **Flags** or **Capitals**), choose a way to play and its settings in the dock that slides up (the region you pick is previewed on the map), then press **Play**. See **Modes** below. A saved game shows as a strip under the topic tiles with **Continue** and **New game**.

The moon / sun button at the top right switches between a light and a dark theme (it starts by following your device; **Match device** in the Stats panel goes back to that).

In **Find the country**, click each country as its name appears. With the default 3 tries per country, after the 2nd miss a subregion
hint appears (on the last try, never with 1 try), and after the last miss (or **Skip**) the country turns red (and stays red) and the camera flies to it; press **Next** or Enter to
continue. The status line shows `found / total · missed · time`. The timer only runs while you're answering: it pauses
while a revealed country waits for Next, when the tab is hidden or the window loses focus, and while you're choosing a topic or setting up.

**Pause** (the ❚❚ button at the top left, beside the name of the game you're playing, or Esc) stops the timer and opens a menu: **Resume**, **Save**
(save and carry on), **Save and exit** (back to the start screen, where Continue picks the game up), **Exit** (two
clicks: quits without keeping the game) and **End game and see results** (two clicks: the remaining countries count as
missed, stay uncoloured and are listed as not reached).

When the game ends, a panel on the right shows your time, found / total with a percentage, first-try finds and the
missed (and not reached) countries, plus (when each country had more than one try) the ones you only found after a wrong try. Click a name to fly the map there and outline it. **Play again** goes back to the start screen.

### Review round

If anything was missed or found only after a wrong try, the end screen offers **Review N countries**. A review is a short game of just those countries, with the ended game's mode, difficulty, tries, timer, flags and region (the count option is ignored, and your remembered options are untouched). Easy choices still come from the whole region, so even a one-country review has four options. If you miss or stumble again, the end screen offers **Review again**; a clean review says "None. All cleared!". Reviews never set a best, are saved and continued like a game (the saved-game strip says "review"), and **Play again** leaves the review set behind.

### Modes

- **Find the country** (default): the game names a country and you click it. A wrong click flashes the country you clicked red and says how far it was from the right one.
- **Name the country**: the map highlights a country (filled yellow, thick blue outline, camera flying to it with its neighbours; map clicks do nothing) and you name it, at one of three **Difficulty** levels:
  - **Easy**: four buttons (keys **1–4**), the answer plus 3 of its 6 nearest countries in the region.
  - **Medium**: a filter box above a list of **all** countries, so the list doesn't give the region away. Typing narrows it (accents and case ignored; alternative names count, so `ivory` finds Côte d'Ivoire); Up/Down and Enter, or a click, pick.
  - **Hard**: type the name and press Enter or **Guess**. Case, accents, punctuation, `&`/`and`, `St`/`Saint` and a leading "The" are ignored, and alternative names work. Small typos are accepted when only one country is the closest match (none for names under 5 letters, 1 for 5–9, 2 for 10+); an exact name always wins, so `Niger` is never read as `Nigeria`. Text that matches no country says "Not a country I know" and `Congo` or `Korea` asks "Which one?"; neither costs a try, and the text stays so you can fix it. Guessing the same wrong country twice costs nothing.

  A wrong guess at any level costs a try, flashes the guessed country red and says `That's Mali, 1,240 km away` (or `a neighbour`). On the last try (never with 1 try) a hint shows the first letter. Region, Countries, Tries and Timer work in both modes.

- **Name the flag**: the panel shows a flag (true proportions) and the map is overlaid with country names. Click the country that has that flag, as in Find (tries, km-out message with the clicked country's flag, subregion hint, Skip and the reveal all work the same). Labels keep a constant size, and where they'd overlap the bigger country's name wins, so zoom in to see more of them. The map isn't highlighted or reframed. No difficulty levels.
- **Pick the flag**: the map highlights a country (like Name the country) and you pick its flag, in a wider panel. **Easy**: four flags (keys **1–4**), the answer plus 3 of its 6 nearest countries in the region. **Medium**: four flags, the answer plus up to 3 lookalikes (Romania/Chad, Indonesia/Monaco/Poland, the Nordic crosses, …) topped up with random countries. **Hard**: 8 flags in a 4×2 grid (keys **1–8**), with up to 4 lookalikes. A wrong pick dims and crosses out that flag and says which country it belongs to.

- **Name the capital**: the map highlights a country (like Name the country) and you give its **capital**, at the same three levels. **Easy**: four capital buttons (keys **1–4**) in a wider panel, the answer plus capitals of 3 of the 6 nearest countries in the region. **Medium**: a filter over a list of **all 198 capitals**. **Hard**: type it: case, accents, punctuation and typos are forgiven as in Name the country, and every accepted name works (`The Hague` for the Netherlands, `Cape Town` for South Africa). A wrong capital costs a try, flashes the country it belongs to and says `That's Lima, the capital of Peru, 1,240 km away`; the last-try hint is the capital's first letter.
- **Match the flags**: a tray of up to 8 flags (6 on a phone) from the game's shuffled countries, refilled as you go. **Drag** a flag onto its country, or **tap or click** a flag to select it and then the country (both work with a mouse and with touch; the arrow keys and Enter select from the keyboard, Esc cancels a drag). A correct drop turns the country green and removes the flag. A wrong drop on a clickable country costs *that flag* a try and says how far out it was; each flag has its own tries, and the subregion hint shows on its last try. Drops on the sea, off the map, outside the region or on a finished country are free. A flag that runs out of tries is revealed in red (the camera doesn't move) and counts as missed. **Skip** gives up the selected flag (or the first). Options: Region, Countries, Tries, Timer and Country names on map (On by default: a flag-recognition game; Off is the real geography test). No difficulty, no Flags beside answers and no countdown. Review, practice, bests and Stats work as in the other modes.
- **Find the capital**: the panel names a capital (`Capital: Nairobi`) and you click its country, as in Find (tries, km-out message with the clicked country's flag, subregion hint, Skip). A reveal says `It's Kenya`.

In both capital modes the **capital's dot** appears on the map once the question is answered: green after a correct answer (until the next answer replaces it), red after a reveal (until Next). It is never shown before the answer. The end screen lists missed and shaky countries as `Kenya · Nairobi`, and clicking one flies there and shows its dot.

A game keeps its mode (and level) for life: **Continue** resumes the saved mode whatever tile is selected, and the tiles only apply to **New game**.

### Alternative names

Hard and Medium also accept alternative names (`Ivory Coast`, `Czech Republic`, `UK`, …). They live in `ALT_NAMES` in `js/names.js` (country id → names), together with `AMBIGUOUS` (names that fit several countries). It is a starter set meant to be tweaked: add what you like. `altNames` in `data/countries.json` stays empty and is not rebuilt. A missing alternative name is never unfair: Hard says "Not a country I know" without costing a try, and Medium still lists the display name.

### Settings

The setup dock lists the settings as rows showing their current value (`Region  Europe ›`); a row opens a small menu above the dock (Esc or a click outside closes it). Rows appear only where they apply. **Clock** holds the Timer and Time per country; **Help** holds Flags beside answers, Country names on map and Flag hint. The choices:

- **Difficulty** (Name the country, Pick the flag and Name the capital, with a line under it describing the choice): Easy, Medium (default) or Hard.
- **Flags beside answers** (Find, Name the country and the capital modes): On (default) or Off. On shows the flag of a guessed or revealed country beside the message (and in the end screen's missed list), after the answer, never before. It is always on in the flag modes, where the flag is the question or the answer.
- **Flag hint** (Find the country only): Off (default) or On. On shows the target's flag beside its name from the start, as a hint. Hinted games have their own bests (the best key ends in `|fh`) and the settings line adds `flag hint`.
- **Country names on map** (the flag modes, Match the flags and the capital modes): On (default) or Off. On labels the countries on the map; Off leaves the map blank, so you rely on knowing where things are. In Pick the flag and Name the capital the highlighted country's own name is then visible (Pick the flag gives no first-letter hint, since the country is already named); in Find the capital, On makes the question a matching exercise and Off is the real geography test.
- **Region**: World (default), one of 5 continents or one of 17 regions, each shown with its country count (e.g. `Western Africa (16)`). Countries outside the region are greyed out and can't be clicked (no try is used), their microstate rings are hidden, and the camera frames the region at the start and after each answer. You can still pan and zoom anywhere, and the reset button goes to the whole world. The subregion hint is hidden when every country in the region shares one subregion (Caribbean, Western Asia), because it would be the same for all of them.
- **Countries**: All, or a short game of 50, 20 or 10 random countries (`?seed` + the same region and count gives the same countries in the same order). In a region the count is capped at the region's size, so 50 in a small region means all of it.
- **Tries**: 1 to 5 per country (default 3).
- **Timer**: on or off. Off hides the time everywhere (status line, pause menu, saved-game line, end screen); it is still counted and saved quietly.
- **Time per country**: Off (default), 10, 20, 30 or 60 seconds, in every mode, independent of the Timer. A countdown starts when a country is asked and runs for the whole country: wrong answers don't reset it, and it stops when the country is answered, revealed or skipped. It freezes exactly when the timer does (pause menu, other overlays, a hidden or unfocused tab). The panel shows a shrinking bar and the seconds left, red for the last 5 s (stepping once a second if your system prefers reduced motion); screen readers are told at 10 s and 5 s. At zero the country is **revealed as missed**, as after the last wrong try, with `Time's up! It's Kenya`; typed or half-typed answers are ignored, and Next starts a fresh countdown. A time-out is an ordinary missed country, so reviews, practice and stats need no special handling; a review copies the game's countdown. The settings line adds `· 20 s per country` when on, and **timed games have their own bests** (the best key gets a `t20` segment; untimed bests are unchanged).

### Map: projection and centre

From the globe button beside the zoom buttons (the only place for it, in setup and while you play) you can change how the world is drawn:

- **Map**: Equal Earth (true sizes, the default), Mercator (true shapes; north of 85° and most of Antarctica are cut off) or Winkel Tripel (balanced).
- **Centre on**: Greenwich (the default) or **Pacific** (centred on 150°E, so Japan, Australia, New Zealand and the islands sit in the middle instead of at the edge). Any centre has to cut the map somewhere, so only these two are offered: Greenwich's seam runs through Chukotka and Fiji (drawn whole, and continuous as you pan), and the Pacific seam runs through the Atlantic and Greenland, which isn't one of the 198 countries, so no playable country is split. The reset button (or `0`) returns to the centre.

Opening the globe popover pauses the timer, like the pause menu, and a change applies at once with all your progress kept. These are remembered with your other options (and exported with them), but they never change scoring: they are not in a game's save, its best or the settings line. `?projection=mercator&centre=pacific` overrides them for one page load without saving. `?debug` shows the choice, and `window.__geogame.view()` returns `{ projection, centre }`.

The last choices are remembered in `localStorage` (key `geogame.v1.prefs`) and shown again on the next visit. A game keeps the
settings it started with, so changing Options never affects a game in progress or a saved one; they apply to the next
**Play** / **New game**. The end screen shows the settings under its heading, e.g. `Name the country (medium) · Western Africa: 10 of 16 countries · 3 tries · timer on` (Find games start `Find the country · `).

### Changing the regions

Everything about which regions exist lives in one table, `js/regions.js`; nothing else names a region or counts its countries.

- **Merge, split, rename or move a region:** edit its entry in `REGIONS` (`label`, `continent`, `subregions`, a list of UN subregion names as in `data/countries.json`). The dropdown, counts, grey-out, summary text and hint rule follow.
- **Move one country to another continent:** add it to `CONTINENT_OVERRIDES` (its region is unchanged).
- **Change a camera frame:** add or edit an entry in `REGION_FRAMES` in `js/map/region-view.js` (`[lon0, lat0, lon1, lat1]`; a box across the antimeridian uses `lon1 > 180`). Regions without an entry are framed automatically.
- Renaming a `label` is free. Changing an `id` makes old saved games and remembered options fall back to World, so keep ids when you only mean to rename.
- `node --test` checks the rules (every UN subregion in exactly one region, every country in one region and one continent, valid ids and frame keys), not fixed numbers, so a tweak that keeps the rules just works.

### Bests, stats and practice

- **Personal bests** are kept per set of options (mode, difficulty where it has one, region, count, tries; the timer isn't part of it). Only a finished normal game can set one: more found, then more first-try finds, then a faster time. The end screen shows a **New best!** badge, or the standing **Best** row when you didn't beat it; reviews, practice and games ended early show neither. The setup dock shows `Best: 47 / 49 · 41 first try · 12:03` (or `No best yet for these options`) for the options currently selected.
- **Stats** (a button on the topic overlay, always there) opens a panel with your bests, your last 20 games (badges: Best, Review, Practice, Ended early) and a **Most missed** list per mode with flags. **Reset stats** takes two clicks and clears only the stats; a saved game and your options stay.
- **Practise your weakest N** (setup dock, and **Practise these N** on the end panel, when the selected mode and region have countries you missed or only found after a wrong try) plays up to 10 of them, worst first by `(missed + ½ × shaky) / seen`, with the dock's options. It is saved and continued like a game, never sets a best, and offers a Review afterwards. The per-country record is kept per mode, and reviews and practice count towards it.
- Stats live in their own `localStorage` key, `geogame.v1.stats` (bad or unrecognised data starts fresh), written when a game ends. `?debug` adds a **Clear stats** button.

### Your data: export and import

The Stats panel's **Your data** section moves your data between browsers, or backs it up. Nothing leaves your browser: a download is a file made locally and an import reads a file you choose.

- **Export everything** downloads `geogame-2026-11-28.json` (your local date): the saved game, your remembered options and your stats. **Export saved game** downloads `geogame-game-2026-11-28.json` with only the saved game (disabled when there is none). Both read what is in `localStorage` now, which a game in progress updates on every answer. Parts that don't exist are left out.
- **Import…** reads a `.json` file (up to 2 MB), checks it, and shows a summary card: what it holds (`Stats: 12 games, 5 bests`, `Saved game: Name the capital (medium), 12 of 50`, `Settings`), when it was exported, and anything **left out** and why (`saved game (unknown mode "capital-xyz")`). Cancel changes nothing.
  - A file that isn't JSON, isn't a Geogame export, is from a different version, is too big or holds nothing usable is refused with a plain message.
  - Each part is checked on its own: a bad one is dropped and listed, and the rest still import. A saved game is only accepted if **Continue could restore it** (the same code, run as a dry run), so a damaged or stale game can never be applied. Stats are all or nothing.
  - **Settings** replace your remembered options. **Stats**: if this browser has none, they are imported; if it has some you choose **Merge** (each best keeps the better one, a tie keeps yours; history is the union without duplicates, newest 20; per-country counts are added, so merging the same file twice double-counts those) or **Replace** (two clicks). A **saved game** is imported if there is none here; if there is one, the card names both and asks: **Replace saved game** (two clicks) or **Keep my saved game**.
  - Parts are applied whole or not at all, and if the browser refuses a write nothing changes (`Couldn't save that: the browser refused to store it`). The topic overlay and dock (Continue, Best line, Practise, options, theme) update without a reload.
- The file is `{ "app": "geogame", "v": 1, "kind": "everything" | "game", "exportedAt", "game"?, "prefs"?, "stats"? }`. `game` is the saved game as stored (its own `v`), `prefs` is `{ "settings" }`, `stats` is the stats object (its own `v`). The game, options and stats keys and versions in `localStorage` are unchanged.

### Saving

The game in progress is saved in `localStorage` (key `geogame.v1.game`) after every answer, when the tab is hidden or
closed, and every 10 s while the timer runs. After a reload the topic overlay offers **Continue** (colours, current
country, tries, hint, time and the game's region come back; the camera starts at the region's frame) or **New game**. A save that no
longer fits the country data is dropped quietly. Finishing or ending a game clears the save.

A timed game's save also holds `countdownMs`, the time left for the current country (written with every save; a missing or out-of-range value restarts that country's full countdown). A review's save also holds `kind: 'review'` and `round` (1 for the first review, 2 for a review of that review, …), and a practice game's holds `kind: 'practice'`; both fields are optional, and a save without them is a normal game.

The save's `settings` holds `{ mode, level, maxTries, timer, count, region, showFlags, showNames, countdown }` (`mode` is `'find'`, `'name'`, `'flag-name'` or `'flag-pick'`, `level` is `'easy'`, `'medium'` or `'hard'` and only matters in Name the country and Pick the flag, `count` is `null` for all countries, `region` is `null` for World or a continent/region id). Missing or invalid values fall back to the
defaults, so an older save with `settings: {}` continues as a Find game with 3 tries, the timer on and the whole world, and a region id that no longer exists also becomes World. A Name game's save also holds the countries guessed wrongly so far (`tried`) and, on Easy, its four `choices`. The `order` may be trimmed to a subset of
countries (with a matching `log`) for a shorter game; the saved `order` wins over `count`.

`/?seed=42` plays the countries in a fixed order (handy for testing). Combine with debug: `/?debug&seed=42`.

### Colour themes and fonts

`css/theme.css` holds two full sets of colour variables, light (also the default) and dark; the page picks one with `data-theme` on `<html>` before first paint. The toggle button cycles light and dark and remembers the choice (the `theme` pref, in the same record as your options and exported with them); with no choice it follows `prefers-color-scheme`. To try another look, add a
`[data-theme="name"] { --ocean: …; }` block overriding any of them and open `/?theme=name` (it wins for that page load and isn't saved).

The fonts, **Space Grotesk** (headings, prompts, big numbers, Play) and **Inter** (everything else), are served from `fonts/` (latin subset, SIL Open Font License, under 150 KB; `node tools/fetch-fonts.mjs` downloaded them once). The page makes no outside requests.

### Debug mode

Open `/?debug` for a small panel showing the hovered country, the last click (country · lon, lat), the zoom level and
the microstate count, the country currently being asked, the seed, the version (`dev` from source; a build's version from `version.txt`), the current game's settings (mode and level; on Easy also the four current choices) and the timer (running / paused, elapsed ms), with a
**Clear save** and **Clear stats** buttons. Pick a target country to see the distance from each click to its border (km, or `inside`).

With `?debug` the page also sets a read-only `window.__geogame` with `target()` (`{ id, name }`, plus `capital` in the capital modes, or `null`), `choices()` (`[{ id, name }]` or `null`) and `settings()` (the settings line, or `null`). The browser tests use it to know the right answer; normal play never loads it.

### Controls

Mouse wheel / trackpad pinch or the `+` / `−` buttons to zoom (1×–40×), drag to pan, `⟲` or `0` to reset.
Keys: `+`/`=`, `-`, `0`, arrow keys (they are ignored while you type in the Name the country text boxes). Esc pauses. The map wraps endlessly east–west.

### Touch screens

The game works on phones and tablets, in both orientations.

- **Gestures:** one finger drags the map, two fingers pinch to zoom (about the midpoint, panning with it), a tap answers. A drag or a pinch never ends in an answer. The `+` / `−` / `⟲` and pause buttons stay, enlarged to 44 px, and microstate rings are bigger so a finger can hit them. Touch never shows the hover colour.
- **Layout:** on a phone, or a tablet held upright, the game and end panels are **bottom sheets** (at most half or just over half the screen, scrolling inside) with the zoom buttons just above them, and the start, Stats and pause cards fill the width and scroll inside. The camera frames the highlighted country, a reveal, an end-screen pick and the region in the part of the map the sheet leaves free. On a wider screen (a tablet held sideways, a phone in landscape, a desktop) panels dock at the side as before; on a short screen the padding is tighter and the zoom buttons move to the left edge. The `?debug` box is hidden on touch and small screens.
- The on-screen keyboard (Hard mode, the Medium filter) is left to the browser. There are no double-tap or two-finger-tap gestures.

### Flags

The 198 flags are SVGs in `flags/<iso2>.svg`, vendored from [hjnilsson/country-flags](https://github.com/hjnilsson/country-flags) at a pinned commit (`COMMIT` in `tools/fetch-flags.mjs`, also in `flags/CREDITS.md`, which lists every file). Nothing is fetched at runtime.

- **Refresh or re-pin:** edit `COMMIT` in `tools/fetch-flags.mjs` and run `node tools/fetch-flags.mjs` (behind an HTTP proxy, add `NODE_USE_ENV_PROXY=1`). It rewrites `flags/*.svg`; update the per-file table in `CREDITS.md` and run `node --test`, whose asset test checks every file (an `<svg>` with a viewBox or size, no scripts, no external links, size under 300 KB, listed in `CREDITS.md`, no strays). `node tools/check-flags.mjs` prints the same report.
- **Lookalike flags:** `SIMILAR_GROUPS` in `js/flags.js` lists sets of confusable flags (country ids). Pick the flag mixes them into its choices; edit the groups to tune the difficulty.
- Wikimedia Commons wasn't reachable when the flags were vendored, so a few licence spot-checks (notably Kosovo) are noted in `CREDITS.md`.

## Testing

**Unit tests** need no install (Node built-ins only):

```
node --test
```

**Browser tests** drive real Chromium with [Playwright](https://playwright.dev) (`@playwright/test`, pinned, the project's one dev-only npm dependency; the site itself has no runtime dependencies, and a unit test checks that):

```
npm install
npx playwright install chromium     # once; downloads Chromium into Playwright's own cache
npm run e2e                         # headless, about a minute
npm run e2e:ui                      # Playwright's UI mode
```

Specs live in `e2e/*.spec.mjs` (helpers in `e2e/helpers.mjs`: `chooseSettings` opens a topic, picks the way to play and sets each row's option) and cover the topic overlay and setup dock, the region preview, the play dock, the theme, all seven modes, save/Continue, the end screen, the review round, bests, practice, the Stats panel, export / import and the countdown (with Playwright's fake clock). `e2e/touch-*.spec.mjs` run in a second Playwright project, `touch` (a Pixel 7 profile with touch events), and cover gestures, touch targets, the map popover and the phone, landscape and tablet layouts; drag and pinch use raw touch events through the DevTools protocol. `npm run e2e` runs both projects. They load `./?seed=42&debug` (relative, so they also run under `/geogame/`), so every run plays the same game, and read the right answer from `window.__geogame` (see Debug mode). `npm run e2e` starts `node tools/serve.mjs 8080` itself, or reuses a server already running there. Reduced motion is on, so the camera jumps instead of flying. Any console error fails a test. After a failure, `npx playwright show-report` opens the report; traces and screenshots are in `test-results/`.

## Building and deploying

The source tree runs as it is (see **Run**). For hosting, one command makes a clean copy with only the files the game needs:

```
npm run build       # → dist/
npm run release     # unit tests → build → every spec against dist/ → release/geogame-<version>.zip
```

**What's in `dist/`:** `index.html`, `version.txt`, and a folder named after the version (`dist/<version>/`) holding `css/`, `js/`, `data/` and `flags/` (with `flags/CREDITS.md`). Nothing else is copied: the build uses an allowlist, so `tools/`, `tests/`, `docs/` and the like never leak in. No minifying: hosts compress files for us.

**Why a versioned folder:** each release lives in a new folder, so returning players get the new code, data and flags straight away instead of stale cached copies. Only `index.html` keeps its name (GitHub Pages caches it for 10 minutes). Data and flags are resolved relative to the code (`new URL('../data/…', import.meta.url)`), so they follow it into the folder. The version is the short commit hash, with `-dirty` when there are uncommitted changes (`node tools/build-site.mjs --version <v>` overrides it). `?debug` shows it.

**Checks:** `npm run e2e:dist` runs the full Playwright suite (both projects) against `dist/` served at `http://localhost:8081/geogame/`, like GitHub Pages, so a missing file or a URL starting with `/` fails. Build first. `npm run release` stops at the first failing stage and writes no zip. A unit test also fails on any root-absolute URL in `index.html`, `css/` or `js/`. To look at a build by hand: `node tools/serve.mjs 8081 --root dist --base /geogame/`.

**GitHub Pages:** `.github/workflows/pages.yml` runs the unit tests, the build and the dist specs on every push to `main` (or by hand from the Actions tab), then deploys `dist/`. It uses GitHub's own actions only. One-time setup:
1. Create the GitHub repo, add it as `origin` and push `main`.
2. In the repo's **Settings → Pages**, set **Source: GitHub Actions**.

The site then lives at `https://<user>.github.io/<repo>/`. If a run fails, its Playwright report is attached to the run.

**Other hosts** (Netlify, Cloudflare Pages, itch.io, any static host): upload the zip from `release/` (or the contents of `dist/`). The zip holds `dist/`'s contents, so it unzips straight into the web root, and any sub-path works.

**Saves on a shared domain:** `localStorage` belongs to the whole origin, and every GitHub project site under `<user>.github.io` shares one. The game's keys all start with `geogame.v1.`, so they don't clash with other sites there.

## Rebuild the map data

`data/countries.json` is committed, so this is only needed to change the data.

```
node tools/build-map.mjs tools/source/ne_10m_admin_0_countries.geojson
```

Download `ne_10m_admin_0_countries.geojson` (about 13 MB) from
[natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson)
into `tools/source/` (git-ignored). The script keeps the 198 countries listed in `tools/country-list.mjs`,
merges Somaliland into Somalia, Northern Cyprus, the Akrotiri and Dhekelia bases and the U.N. buffer zone into Cyprus, Baikonur into Kazakhstan and Guantanamo Bay into Cuba, draws everything else (dependencies, disputed or unclaimed spots) as non-clickable scenery, thins the outlines (0.008°, every island kept) and writes the compact version-2 format (`js/map/data.js`). It exits non-zero if any of the 198 is missing, if the source has a feature that is in none of those lists, or if the file is over 2.5 MB.

## Capitals data

`data/capitals.json` (committed, about 20 KB) holds, for each of the 198 countries, its primary capital `name`, its `lonLat` and `also` (other accepted answers). It is built from Natural Earth's populated places, which tags one capital per country and gets several wrong for a quiz, so `tools/capital-overrides.mjs` decides every case that isn't a plain single capital (several legitimate capitals, contested ones, city-states, naming fixes). To regenerate:

```
curl -sSL -o tools/source/ne_10m_populated_places_simple.geojson \
  https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_populated_places_simple.geojson
node tools/build-capitals.mjs tools/source/ne_10m_populated_places_simple.geojson
```

The script lists any country with no capital or several and exits non-zero, so nothing is guessed. Extra spellings go in `CAPITAL_ALT_NAMES` in `js/capitals.js` (empty today: `also` covers them). `node --test` checks rules rather than lists (every country has a capital, no two share a name, every point lies in or near its country).

## Data

Country outlines come from [Natural Earth](https://www.naturalearthdata.com/) 1:10m admin-0 countries
(public domain), natural-earth-vector `VERSION` 5.2.0-pre.
