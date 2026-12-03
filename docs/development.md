# Developing Geography Game

Reference for working on the code and data. Linked from the main README.

## Testing

**Unit tests** need no install (Node built-ins only):

```
node --test
```

**Browser tests** drive real Chromium with [Playwright](https://playwright.dev) (`@playwright/test`, pinned, a dev-only npm dependency; the other is `sharp`, used only by the terrain build; the site itself has no runtime dependencies, and a unit test checks that):

```
npm install
npx playwright install chromium     # once; downloads Chromium into Playwright's own cache
npm run e2e                         # headless, about a minute
npm run e2e:ui                      # Playwright's UI mode
```

Specs live in `e2e/*.spec.mjs` (helpers in `e2e/helpers.mjs`: `chooseSettings` opens a topic, picks the way to play and sets each row's option) and cover the topic overlay and setup dock, the region preview, the play dock, the theme, all seven modes, save/Continue, the end screen, the review round, bests, practice, the Stats panel, export / import and the countdown (with Playwright's fake clock). `e2e/touch-*.spec.mjs` run in a second Playwright project, `touch` (a Pixel 7 profile with touch events), and cover gestures, touch targets, the map popover and the phone, landscape and tablet layouts; drag and pinch use raw touch events through the DevTools protocol. `npm run e2e` runs both projects. They load `./?seed=42&debug` (relative, so they also run under `/geogame/`), so every run plays the same game, and read the right answer from `window.__geogame` (see Debug mode). `npm run e2e` starts `node tools/serve.mjs 8080` itself, or reuses a server already running there. Reduced motion is on, so the camera jumps instead of flying. Any console error fails a test. After a failure, `npx playwright show-report` opens the report; traces and screenshots are in `test-results/`.

## Building and deploying

The source tree runs as it is (see "Run it" in the main README). For hosting, one command makes a clean copy with only the files the game needs:

```
npm run build       # → dist/
npm run release     # unit tests → build → every spec against dist/ → release/geogame-<version>.zip
```

**What's in `dist/`:** `index.html`, `version.txt`, and a folder named after the version (`dist/<version>/`) holding `css/`, `js/`, `data/` and `flags/` (with `flags/CREDITS.md`). Nothing else is copied: the build uses an allowlist, so `tools/`, `tests/`, `docs/` and the like never leak in. No minifying: hosts compress files for us.

**Why a versioned folder:** each release lives in a new folder, so returning players get the new code, data and flags straight away instead of stale cached copies. Only `index.html` keeps its name (it revalidates on every load). Data and flags are resolved relative to the code (`new URL('../data/…', import.meta.url)`), so they follow it into the folder. The version is the short commit hash, with `-dirty` when there are uncommitted changes (`node tools/build-site.mjs --version <v>` overrides it). `?debug` shows it.

**Checks:** `npm run e2e:dist` runs the full Playwright suite (both projects) against `dist/` served at `http://localhost:8081/geogame/`, like GitHub Pages, so a missing file or a URL starting with `/` fails. Build first. `npm run release` stops at the first failing stage and writes no zip. A unit test also fails on any root-absolute URL in `index.html`, `css/` or `js/`. To look at a build by hand: `node tools/serve.mjs 8081 --root dist --base /geogame/`.

**Hosting: Cloudflare** (M23). `https://geo.30kft.co.uk` is a Cloudflare Worker named `geogame` with static assets only (`wrangler.jsonc`: `assets.directory: ./dist`, no script). Three GitHub Actions workflows, all started by hand or by a push to `main`; nothing has to run on a laptop. Wrangler runs through `npx wrangler@<pinned>` in CI only (the version is in each workflow's `WRANGLER` variable), never in `package.json`.

| Workflow | When | What |
|---|---|---|
| `terrain-sources.yml` | by hand, once (safe to re-run) | downloads the 8 NASA JPEGs listed in `tools/terrain-sources.json`, checks size and SHA-256, uploads the ones R2 lacks to `sources/bmng/august/` in the bucket |
| `terrain-build.yml` | by hand (inputs `maxzoom`, `quality`); run it on `main` | unit tests, sources from R2, `node tools/build-terrain.mjs --workers $(nproc)`, one tar to `terrain/<terrain-version>.tar` in R2, then commits `terrain.version` (`[terrain] <version>`) and, on `main`, starts a deploy |
| `deploy.yml` | push to `main`, or by hand | unit tests, reads `terrain.version`, unpacks that tar into `dist/terrain/<version>/`, `npm run build`, `wrangler deploy`. A missing `terrain.version` or tar fails the deploy. Then it checks the live site has the terrain tag and tiles, deploys once more if not, and fails the job if still not (a deploy once reported success while the live page had no terrain). Runs only from `main` |

The terrain version is the short hash of the commit the tiles were built from, plus `-z<maxzoom>` / `-q<quality>` when not the defaults. `terrain.version` (one line, at the repo root) pins the bundle a deploy ships, so a code-only push never rebuilds tiles and every deploy is reproducible. To **roll back**: revert the `terrain.version` commit (or the code commit) on `main`, or re-run Deploy after pinning an older version; old tars stay in R2.

**Caching:** `build-site.mjs` writes `dist/_headers`: `/<version>/*` and `/terrain/*` are `Cache-Control: public, max-age=31536000, immutable`; `index.html` and `version.txt` keep Cloudflare's default (revalidate). Tile URLs don't change when only code does, because the tiles sit outside the code's folder (`index.html` names them in `<meta name="geogame-terrain" content="terrain/<terrain-version>/">`). Check with `curl -I` on `index.html`, a code file and a tile.

**One-time setup (by hand):**
1. Add `30kft.co.uk` to Cloudflare as a **full** zone. Before switching the nameservers, check the imported DNS records against the current ones (mail MX, SPF/DKIM, anything else on the domain), then switch.
2. R2: create the private bucket **`30kft-prod-geo-game-assets`** (no public access, no r2.dev).
3. Create the Worker `geogame` once (dashboard: Workers & Pages → Create → Worker, or `npx wrangler@4 login` then a first `wrangler deploy`); a scoped API token can't create a Worker.
4. API token with Workers Scripts: Edit, Workers R2 Storage: Edit, and Zone → Workers Routes: Edit for `30kft.co.uk` only. GitHub secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`, stored as **environment secrets** in the environment `geogame-cloudflare` (every job names it with `environment:`; a job that does not gets empty values). Never put either in the repo or in logs.
5. Workflows run by hand only show up in the Actions tab from the default branch, and deploys run only from `main`, so merge to `main` first. Then run **Terrain sources to R2**, then **Build terrain** (on `main`), which pins `terrain.version` and deploys.
6. First deploy goes to the `geogame.<account>.workers.dev` URL: check the game, terrain at every level and the headers. Then the `routes` entry in `wrangler.jsonc` (`geo.30kft.co.uk`, `custom_domain: true`) attaches the domain on the next deploy; Cloudflare makes the DNS record and the certificate.

**Free limits:** Worker static assets allow 20 000 files per version and 25 MiB per file (we ship about 7 500; one more terrain level would roughly quadruple the tiles, and then they move to an R2 bucket on their own host); R2's free tier is 10 GB-month and 1 M writes a month (we use about 0.5 GB and a few dozen operations per build).

**Checks before pushing to `main`:** the workflows run the unit tests only (the Playwright specs are too slow), so run `npm run build && npm run e2e:dist` locally first. `npm run build` ships a local `terrain/` as the unversioned `terrain/local/` if you have built one, and `--terrain <dir> --terrain-version <v>` ships an unpacked bundle, as the deploy does.

**GitHub Pages** was used before M23 and is switched off; `pages.yml` is deleted.

**Other hosts** (Netlify, any static host): upload the zip from `release/` (or the contents of `dist/`). The zip holds `dist/`'s contents, so it unzips straight into the web root, and any sub-path works. The `_headers` file is read by Cloudflare and Netlify.

**Saves on a shared domain:** `localStorage` belongs to the whole origin, and every GitHub project site under `<user>.github.io` shares one. The game's keys all start with `geogame.v1.`, so they don't clash with other sites there.

## Debug mode

Open `/?debug` for a small panel showing the hovered country, the last click (country · lon, lat), the zoom level and
the microstate count, the country currently being asked, the seed, the version (`dev` from source; a build's version from `version.txt`), the current game's settings (mode and level; on Easy also the four current choices) and the timer (running / paused, elapsed ms), with a
**Clear save** and **Clear stats** buttons. Pick a target country to see the distance from each click to its border (km, or `inside`).

With `?debug` the page also sets a read-only `window.__geogame` with `target()` (`{ id, name }`, plus `capital` in the capital modes, or `null`), `choices()` (`[{ id, name }]` or `null`) and `settings()` (the settings line, or `null`). The browser tests use it to know the right answer; normal play never loads it.

## Saving (localStorage format)

The game in progress is saved in `localStorage` (key `geogame.v1.game`) after every answer, when the tab is hidden or
closed, and every 10 s while the timer runs. After a reload the topic overlay offers **Continue** (colours, current
country, tries, hint, time and the game's region come back; the camera starts at the region's frame) or **New game**. A save that no
longer fits the country data is dropped quietly. Finishing or ending a game clears the save.

A timed game's save also holds `countdownMs`, the time left for the current country (written with every save; a missing or out-of-range value restarts that country's full countdown). A review's save also holds `kind: 'review'` and `round` (1 for the first review, 2 for a review of that review, …), and a practice game's holds `kind: 'practice'`; both fields are optional, and a save without them is a normal game.

The save's `settings` holds `{ mode, level, maxTries, timer, count, region, showFlags, showNames, countdown }` (`mode` is `'find'`, `'name'`, `'flag-name'` or `'flag-pick'`, `level` is `'easy'`, `'medium'` or `'hard'` and only matters in Name the country and Pick the flag, `count` is `null` for all countries, `region` is `null` for World or a continent/region id). Missing or invalid values fall back to the
defaults, so an older save with `settings: {}` continues as a Find game with 3 tries, the timer on and the whole world, and a region id that no longer exists also becomes World. A Name game's save also holds the countries guessed wrongly so far (`tried`) and, on Easy, its four `choices`. The `order` may be trimmed to a subset of
countries (with a matching `log`) for a shorter game; the saved `order` wins over `count`.

`/?seed=42` plays the countries in a fixed order (handy for testing). Combine with debug: `/?debug&seed=42`.

## Changing the regions

Everything about which regions exist lives in one table, `js/regions.js`; nothing else names a region or counts its countries.

- **Merge, split, rename or move a region:** edit its entry in `REGIONS` (`label`, `continent`, `subregions`, a list of UN subregion names as in `data/countries.json`). The dropdown, counts, grey-out, summary text and hint rule follow.
- **Move one country to another continent:** add it to `CONTINENT_OVERRIDES` (its region is unchanged).
- **Change a camera frame:** add or edit an entry in `REGION_FRAMES` in `js/map/region-view.js` (`[lon0, lat0, lon1, lat1]`; a box across the antimeridian uses `lon1 > 180`). Regions without an entry are framed automatically.
- Renaming a `label` is free. Changing an `id` makes old saved games and remembered options fall back to World, so keep ids when you only mean to rename.
- `node --test` checks the rules (every UN subregion in exactly one region, every country in one region and one continent, valid ids and frame keys), not fixed numbers, so a tweak that keeps the rules just works.

## Alternative names

Hard and Medium also accept alternative names (`Ivory Coast`, `Czech Republic`, `UK`, …). They live in `ALT_NAMES` in `js/names.js` (country id → names), together with `AMBIGUOUS` (names that fit several countries). It is a starter set meant to be tweaked: add what you like. `altNames` in `data/countries.json` stays empty and is not rebuilt. A missing alternative name is never unfair: Hard says "Not a country I know" without costing a try, and Medium still lists the display name.

## Colour themes and fonts

`css/theme.css` holds two full sets of colour variables, light (also the default) and dark; the page picks one with `data-theme` on `<html>` before first paint. The toggle button cycles light and dark and remembers the choice (the `theme` pref, in the same record as your options and exported with them); with no choice it follows `prefers-color-scheme`. To try another look, add a
`[data-theme="name"] { --ocean: …; }` block overriding any of them and open `/?theme=name` (it wins for that page load and isn't saved).

The fonts, **Space Grotesk** (headings, prompts, big numbers, Play) and **Inter** (everything else), are served from `fonts/` (latin subset, SIL Open Font License, under 150 KB; `node tools/fetch-fonts.mjs` downloaded them once). The page makes no outside requests.

## Flags

The 198 flags are SVGs in `flags/<iso2>.svg`, vendored from [hjnilsson/country-flags](https://github.com/hjnilsson/country-flags) at a pinned commit (`COMMIT` in `tools/fetch-flags.mjs`, also in `flags/CREDITS.md`, which lists every file). Nothing is fetched at runtime.

- **Refresh or re-pin:** edit `COMMIT` in `tools/fetch-flags.mjs` and run `node tools/fetch-flags.mjs` (behind an HTTP proxy, add `NODE_USE_ENV_PROXY=1`). It rewrites `flags/*.svg`; update the per-file table in `CREDITS.md` and run `node --test`, whose asset test checks every file (an `<svg>` with a viewBox or size, no scripts, no external links, size under 300 KB, listed in `CREDITS.md`, no strays). `node tools/check-flags.mjs` prints the same report.
- **Lookalike flags:** `SIMILAR_GROUPS` in `js/flags.js` lists sets of confusable flags (country ids). Pick the flag mixes them into its choices; edit the groups to tune the difficulty.
- Wikimedia Commons wasn't reachable when the flags were vendored, so a few licence spot-checks (notably Kosovo) are noted in `CREDITS.md`.

## Rebuild the map data

`data/countries.json` is committed, so this is only needed to change the data.

```
node tools/build-map.mjs tools/source/ne_10m_admin_0_countries.geojson
node tools/build-map.mjs tools/source/ne_10m_admin_0_countries.geojson --tolerance 0.04 --topology --out data/countries-lite.json   # the lighter outlines phones load (then node tools/sync-lite.mjs, after build-ice)

**Lighter outlines for phones** (`data/countries-lite.json`): the same map (every country, name, island and territory) simplified to 0.04° instead of 0.008° (with `--topology`: each shared border is thinned once, so neighbouring countries keep meeting instead of drifting apart), 74 k points instead of 195 k and 650 KB instead of 1.5 MB. A device with a coarse pointer loads it instead of `countries.json` (`mapFile()` in `js/map/data.js`); `?map=full` or `?map=lite` overrides the choice for one page load. What a phone repaints on every pan and zoom frame grows with the points on screen: in a Chromium phone emulation (4× CPU throttle) raster work on the plain map halved and main-thread work fell about 20%. The game logic uses whichever file was loaded, so distances differ by a few km and 7 of 198 nearest-6 neighbour lists differ slightly (mostly two near-equal neighbours swapping places). Saves, stats and bests don't depend on the geometry.

**Antarctica's outline** is the one the satellite picture shows, not Natural Earth's, which stops at the continent and leaves out the big ice shelves (they would stay bright when the rest of the land is dimmed). After `node tools/build-map.mjs …`, run `node tools/build-ice.mjs` (needs the Blue Marble tiles; `--debug overlay.png` writes a look at the result): it thresholds the picture's southern strip for snow and ice, joins it with Natural Earth's polygon, closes and fills it, traces the outline and thins it, and rewrites the `ATA` scenery in `data/countries.json`; then `node tools/sync-lite.mjs` copies it into `data/countries-lite.json`. The ring goes round the pole as a coast path from -180° to 180°, which `js/map/seam.js` closes along the pole when drawing (down each edge of the world in 2° steps, so a bent edge like Winkel Tripel's is followed). `tools/ice.mjs` holds the raster helpers, tested in `tests/ice.test.mjs`.

Features folded into another country (`MERGES`: Somaliland into Somalia, Northern Cyprus, the buffer zone and the UK bases into Cyprus, Baikonur into Kazakhstan, Guantanamo into Cuba) have their shared borders dissolved (`tools/dissolve.mjs`), so there's no line between the pieces and a filled hole leaves no ring.

France's overseas departments (French Guiana, Guadeloupe, Martinique, Réunion, Mayotte) are part of France's Natural Earth feature, so the build splits them off into scenery (`DETACH` in `tools/country-list.mjs`), as Greenland is for Denmark: distances, framing and nearby countries use mainland France and Corsica only.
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

## Data sources

Country outlines come from [Natural Earth](https://www.naturalearthdata.com/) 1:10m admin-0 countries
(public domain), natural-earth-vector `VERSION` 5.2.0-pre.

## Terrain background (experiment, branch `terrain-background`)

The globe popover has a **Background** choice: **Plain**, **Terrain** or **Terrain (light, for phones)**: a satellite picture with relief and sea-floor shading behind the outlines, with the map's colours re-chosen for it (`#map.terrain` in `css/main.css`, the same in both themes): land isn't filled, borders are light lines, correct / missed / wrong / target colours are bright and let the picture show through (the target most strongly), countries outside the region are dimmed with a dark veil rather than greyed, the region being previewed is just outlined more strongly, capital dots are cream, and the page colour outside the world's outline becomes the picture's deep sea so the edge doesn't jump. The tokens are set on `#map`, so docks, buttons and text keep their theme. The projections are Winkel Tripel (the default) and Mercator; Equal Earth was dropped.

**Source:** NASA's *Blue Marble Next Generation*, August, topography and bathymetry (86 400 × 43 200 px, about 500 m a pixel, equirectangular), from [science.nasa.gov](https://science.nasa.gov/earth/earth-observatory/blue-marble-next-generation/base-topography-bathymetry/). August has the least snow, and the bathymetry gives the sea some texture. Credit: NASA Earth Observatory (Reto Stöckli, Robert Simmon). NASA media may be used freely ([guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/)); it must not imply NASA endorses the game. The earlier Natural Earth pictures still work as a fallback source (`--source ne`).

**How it's drawn (like a web map):** the picture is a **tile pyramid** per projection and centre, `terrain/<projection>[-<centre>]/<z>/<x>/<y>.webp`. Level z has 2^z columns of 512 px tiles that are square in map units (`js/map/tiles.js`, pure and tested). Levels 0–5 are built for every tile (`TERRAIN_DENSE_ZOOM`; level 5 is 16 384 px across the world). **Level 6** (32 768 px, the source's real resolution) is built only for **Winkel Tripel** (`TERRAIN_MAX_ZOOM`) and only **over countries**: the build draws the 198 countries into a mask (`tools/terrain-mask.mjs`), projects every land pixel into the tile grid, and keeps those tiles plus a ring of neighbours (about 55% of the level; Antarctica, the Arctic Ocean, open sea and Greenland, which is not a country, are left out). `terrain/<set>/meta.json` lists which level-6 tiles exist, as runs of rows per column. `js/map/terrain-layer.js` draws only the tiles on screen onto a canvas behind the SVG, at the level that matches the zoom, fetching them on demand. It reads `meta.json` before it goes finer than level 5, never asks for a tile that isn't listed, and draws the nearest existing ancestor instead (so past the coast the picture is the level-5 one, stretched). Until a tile arrives its coarser parent is drawn in its place (levels 0–2 are always loaded) and an LRU cache keeps a bounded number. The canvas sits at `z-index: -1`, so the `<body>` must not paint the sea colour (only `<html>` does).

`?debug` also has `__geogame.terrain()`: `{ level, cached, ready, failed, waiting, loading, meta }` for the terrain layer (null when it is off), which the specs use to check the layer isn't stuck.

**Quality levels** are caps on the same tiles (`terrainSettings`): standard goes to the finest level and draws at the screen's pixel ratio up to 2; light stops one level coarser and always draws at a pixel ratio of 1 (a quarter of the pixels on a retina screen), with a smaller cache. The choice is `terrain: 'standard' | 'light'` in the map prefs (present only when on). Nothing picks a level automatically yet.

Build the tiles (not committed yet; about 7 200 files, about 80 MB; **about 2 minutes** on an 18-core Mac):

```
npm install                                   # sharp is a dev-only dependency, used only by this build
# download the eight 21 600 px JPEGs (A1 … D2, 401 MB) into tools/source/bmng/august/ (see the top of tools/build-terrain.mjs)
node tools/build-terrain.mjs [--only winkel-tripel] [--maxzoom 6] [--quality 80] [--workers 17] [--block 8] [--source bmng|ne]
```

**The pipeline** (`tools/build-terrain.mjs`, `terrain-tile.mjs`, `terrain-worker.mjs`, `terrain-mask.mjs`):
1. The eight JPEG tiles (A–D west to east, 1 north of the equator, 2 south) are decoded by `sharp` at half size into one 43 200 × 21 600 mosaic in shared memory (2.8 GB; no level up to 6 needs the full-size picture), then halved repeatedly (Lanczos) into a chain of mips, so a coarse tile samples an averaged copy and never aliases. Each tile uses the smallest mip that has a pixel for each of its own.
2. A pool of worker threads, one per core, takes tiles from one queue. They share the picture through `SharedArrayBuffer`s, so there is one copy in memory.
3. For each pixel of a tile (`renderTile`): find its place in the projection's world rectangle, run the game's own projection code backwards (`js/map/projections`, so the picture can't drift from the outlines) to get longitude and latitude, look that up with a bilinear blend, and leave it transparent outside the projection's outline.
4. The inverse (an iterative solve for Winkel Tripel) is the costly part, so it is solved exactly every 8 pixels and interpolated between; each block is checked against an exact solve at its middle and falls back to exact per-pixel where it is off by more than a quarter of a source pixel (near the poles, on the outline, at the east–west seam). `tests/terrain-tile.test.mjs` checks the output against the projection run backwards on a made-up picture whose colours encode their position, and that interpolating matches solving every pixel.
5. `sharp` encodes each tile as webp and the worker writes it. Each set's folder is wiped first, so tiles from two builds never mix.

`npm run build` ships `terrain/` when it exists.

**Caching:** the dev server (`tools/serve.mjs`) sends `Cache-Control: public, max-age=31536000, immutable` for terrain tiles only (everything else, `meta.json` included, stays `no-cache`), so the browser doesn't ask the server about a tile every time the layer re-shows it. After rebuilding the tiles, hard-refresh (or tick "Disable cache" in the dev tools). A build's tiles live in a folder named after the commit, so they are safe to cache for good on a host that lets you set headers; GitHub Pages doesn't (it sends `max-age=600`).
