# Milestone 1: Map Data + Equal Earth Rendering

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design.

**Status: ✅ Done** (`5ef9ada` … `b0ea400`, then `e472dc4` and `49e4a69`; see "M1 extras" in `first-steps.md`). Later changes are noted in place as *(Since …)*.

## Goal
Open `index.html` from a local static server and see all **198** country outlines drawn in the Equal Earth projection, each one a separate SVG path with hover highlighting. No game logic yet.

## Hard rules
- Vanilla JS (ES modules), CSS and HTML. **No npm packages, CDNs or third-party code** — not even in tooling. *(Since M9: one dev-only exception, `@playwright/test`, for the browser tests.)*
- Node is allowed for the one-off data script and for tests, using built-ins only (`node:fs`, `node:path`, `node:test`, `node:assert`).
- The game must run as a static site. Serve locally with `python3 -m http.server` (ES modules and `fetch` don't work over `file://`). *(As built: `node tools/serve.mjs` replaced it, `e472dc4`.)*
- Target recent Chrome and Firefox only.
- Keep commits atomic: one step below = one commit.

## Deliverables
```
index.html
css/main.css
js/main.js                         // loads data, builds map
js/map/render.js                   // countries.json → SVG
js/map/projections/equal-earth.js  // project + invert
data/countries.json                // generated, committed
tools/build-map.mjs                // Natural Earth → countries.json
tools/country-list.mjs             // the 198 allowlist + merges + name overrides
tools/source/                      // raw download, git-ignored
tests/equal-earth.test.mjs         // node --test
.gitignore
README.md                          // how to serve, test, rebuild data
```

## 1. Source data
- File: `ne_50m_admin_0_countries.geojson` from the Natural Earth repo: `https://github.com/nvkelso/natural-earth-vector` → `geojson/`.
- If the agent has no network access, the user downloads it into `tools/source/`. The script takes the path as an argument.
- Useful properties: `ADM0_A3` (stable id), `ISO_A2_EH` (use this, not `ISO_A2`, which is `-99` for France, Norway and Kosovo), `NAME`, `TYPE`.
- Licence: public domain. Record the source and Natural Earth version in `countries.json` and the README.

## 2. Country list (`tools/country-list.mjs`)
- An explicit allowlist of **198** `ADM0_A3` codes: the 193 UN members + Vatican City + Palestine + Taiwan + Kosovo + Western Sahara.
- **Merges:** Somaliland → Somalia, Northern Cyprus → Cyprus. Check the actual `ADM0_A3` codes in the source file; don't assume them.
- **Drop:** everything else (dependencies, territories, small zones such as UN buffer areas or military bases). The script logs every dropped feature.
- **Name overrides:** a small map for preferred display names (e.g. `Côte d'Ivoire`, `Czechia`, `Eswatini`), where `NAME` differs.
- Overseas parts stay with their parent feature as Natural Earth has them (e.g. French Guiana stays part of France).

## 3. Build script (`tools/build-map.mjs`)
Usage: `node tools/build-map.mjs tools/source/ne_50m_admin_0_countries.geojson`

Steps:
1. Read the GeoJSON. Normalise `Polygon` to `MultiPolygon`.
2. Apply the allowlist and merges. **Fail with a non-zero exit code** if any of the 198 is missing, or if the count isn't exactly 198.
3. Simplify each ring with Douglas–Peucker (start at tolerance ~0.02°; tune by eye). *(Since M2: 0.005°, `6cfbbbc`, for smoother coasts at 40×.)*
   - Never reduce a ring below 4 points.
   - Drop tiny island rings below an area threshold, **but never drop a country's largest ring** (that keeps microstates and island nations visible).
4. Round coordinates to 3 decimals.
5. Write `data/countries.json`:
```json
{
  "version": 1,
  "source": "Natural Earth 1:50m admin-0 countries vX.Y.Z (public domain)",
  "countries": [
    {
      "id": "FRA",
      "iso2": "FR",
      "name": "France",
      "altNames": [],
      "polygons": [[[[2.513, 51.149], [2.658, 50.797]]]]
    }
  ]
}
```
   - `polygons` is a GeoJSON MultiPolygon: polygon → rings (first ring outer, the rest are holes) → `[lon, lat]` points.
   - `altNames` stays empty in this milestone. *(It still is: M7 put alternative names in `ALT_NAMES` in `js/names.js`. M1 also added a top-level `territories` list (decorative scenery, `49e4a69`), and M3 a `subregion` per country.)*
6. Print a summary: number of countries, number of dropped features, total points and file size. Aim for under ~1.5 MB. *(Now about 1.4 MB, 80,499 points.)*

Antimeridian: Natural Earth already splits rings at ±180° (Russia, Fiji), so they need no special handling in Equal Earth.

## 4. Equal Earth projection (`js/map/projections/equal-earth.js`)
Export `{ name: 'equal-earth', project([lon, lat]) → [x, y], invert([x, y]) → [lon, lat] }`. Lon and lat are in degrees. x and y are in unit-sphere coordinates, with y pointing **up**.

Constants: `A1 = 1.340264`, `A2 = -0.081106`, `A3 = 0.000893`, `A4 = 0.003796`, `M = √3 / 2`.

Forward (λ, φ in radians):
```
θ = asin(M · sin φ)
x = λ · cos θ / (M · (A1 + 3·A2·θ² + θ⁶·(7·A3 + 9·A4·θ²)))
y = θ · (A1 + A2·θ² + θ⁶·(A3 + A4·θ²))
```
Inverse: Newton's method on θ (start at θ = y; stop when |Δ| < 1e-9, max 12 iterations):
```
f(θ)  = θ · (A1 + A2·θ² + θ⁶·(A3 + A4·θ²)) − y
f'(θ) = A1 + 3·A2·θ² + θ⁶·(7·A3 + 9·A4·θ²)
θ ← θ − f(θ) / f'(θ)
φ = asin(sin θ / M)
λ = M · x · f'(θ) / cos θ
```
Extent at scale 1: x ≈ ±2.7207, y ≈ ±1.3173. *(As built: the real extent is x ≈ ±2.7066, y ≈ ±1.3174; see `design/milestone-2-notes.md`.)*

## 5. Rendering (`js/map/render.js`, `js/main.js`)
- `main.js` fetches `data/countries.json` and calls `renderMap(svgEl, countries, projection)`. *(Now `renderMap(svg, countries, projection, territories = [])`.)*
- Each country becomes one `<path>` with `data-id="FRA"` and a `d` attribute built from all its rings (`M…L…Z` per ring). Use `fill-rule="evenodd"` so holes render as holes.
- Scale the projected coordinates by 100 and **negate y** (SVG's y axis points down). Round path coordinates to 2 decimals.
- Set the `viewBox` from the projected extent (about `-272.07 -131.73 544.14 263.46`). *(As built: about `-270.66 -131.74 541.33 263.47`.)*
- The SVG fills the window, with `preserveAspectRatio="xMidYMid meet"`. *(Since M2: `none`, with the viewBox always set to the window's aspect ratio by `viewport.js`.)*
- CSS: an ocean background colour, country fill and thin strokes using `vector-effect: non-scaling-stroke`, and a `:hover` highlight. *(Since M2: hover is `data-state="hover"`, set from JS.)*
- Log the number of countries rendered to the console.
- Projections are passed in as a parameter, so adding another projection later needs no changes to the renderer.

## 6. Tests (`node --test tests/`; on Node 22 run plain `node --test`)
- **Round trip:** `invert(project(p)) ≈ p` within 1e-6° for a grid of points (lon −180…180, lat −85…85, step 15°).
- **Known values:** project([0, 0]) = [0, 0]. Points on the equator have y = 0. The y value at lat 90 matches the extent.
- **Data sanity** (reading `data/countries.json`): exactly 198 countries, unique ids, every country has at least one ring with at least 4 points, and every `iso2` is 2 letters. Kosovo's `iso2` is `XK`.

## Acceptance checklist
*Signed off at the time; the individual checks below were not recorded, so they stay unticked.*
- [ ] `node tools/build-map.mjs <path>` exits 0 and prints its summary; `data/countries.json` is under ~1.5 MB.
- [ ] `node --test tests/` passes.
- [ ] `python3 -m http.server` (now `node tools/serve.mjs`) + open `/`: the whole world appears in the Equal Earth projection, with no stray lines across the map. The console says 198 countries.
- [ ] Hovering highlights a single country. Vatican City, Monaco, Nauru and Tuvalu exist as paths (they may be tiny — click areas come in milestone 2).
- [ ] Works in Chrome and Firefox with no console errors. *(Firefox not checked by hand, and the browser tests run Chromium only.)*
- [ ] The README explains how to serve the game, run the tests and rebuild the data.

## First steps (suggested commit order)
1. Scaffold: `index.html`, `css/main.css`, empty `js/main.js`, `.gitignore` (`tools/source/`), `README.md`.
2. Equal Earth module + round-trip tests.
3. `country-list.mjs`: the 198 allowlist, merges and name overrides.
4. `build-map.mjs`: load, filter and validate (no simplification yet). Generate the data and check the count.
5. Add simplification, island dropping and rounding. Regenerate the data and check its size.
6. Renderer + `main.js` wiring + styles. Check the map visually.
7. Data sanity tests. Tick off the acceptance checklist.

## Out of scope (later milestones)
Pan/zoom, click areas for microstates, the game loop, distance calculation, saving progress, flags.
