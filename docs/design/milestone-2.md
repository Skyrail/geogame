# Milestone 2: Pan/Zoom, Wrap + Hit-Testing

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design and `design/milestone-1.md` for what exists.

**Status: ✅ Done** (`54789d2` … `93ed0a2`, then `55f1077` and `6cfbbbc`). Deviations are in `design/milestone-2-notes.md`; later changes are noted in place as *(Since …)*.

## Goal
The player can zoom (wheel, buttons, keys) and drag the map. The map wraps east–west without end. Every one of the 198 countries can be clicked at any zoom level, including microstates. A click gives a country id and a lon/lat. In debug mode the click also shows the distance (km) to a chosen target country. There is still no game loop.

## Starting point (end of M1)
- `js/map/render.js` builds `<g id="territories">` (decorative, `pointer-events: none`) and `<g id="countries">`, one `<path data-id>` per country, scaled ×100 with y negated.
- Hover is CSS `:hover`. Each country path has a `<title>` with its name.
- `tools/serve.mjs` serves the site. Tests run with `node --test`.

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code.
- Node built-ins only for tools and tests.
- Recent Chrome and Firefox. Desktop first, but use **Pointer Events** throughout so touch can be added later without a rewrite.
- One numbered step below = one commit.

## Decisions
| Topic | Decision |
|---|---|
| Wrap | Endless horizontal wrap: 3 copies of the world, with the viewport centre kept in the middle copy |
| Zoom | 1×–40×. 1× = whole world fits the window height. Vertical pan is clamped |
| Microstates | Circular click area, chosen **automatically by size**. A faint ring is visible **at low zoom only** |
| Click in M2 | Debug readout (`?debug`) + `js/geo/distance.js` with tests, built now so M3 only adds game logic |
| Country names | **Remove `<title>` tooltips.** They would give away the answer in "Find the country" |

## Deliverables
```
js/map/render.js        // CHANGED: world group, 3 copies, microstate circles, setCountryState()
js/map/viewport.js      // NEW: pure view-state maths (no DOM)
js/map/input-mouse.js   // NEW: wheel, drag, keys → viewport calls (touch gets its own module later: input-touch.js, M15)
js/map/hit-test.js      // NEW: event → { id, lonLat } | null
js/geo/distance.js      // NEW: haversine, point-in-polygon, distance to nearest border
js/debug.js             // NEW: ?debug readout panel
js/main.js              // CHANGED: wiring, emits 'countryclick'
index.html, css/main.css  // CHANGED: zoom buttons, debug panel, ring styles
tests/viewport.test.mjs
tests/distance.test.mjs
tests/microstates.test.mjs
```

## 1. Rendering changes (`render.js`)
- Build one `<g class="world">` containing, in this order: `.territories`, `.countries`, `.microstates`. Use **classes, not ids**, because the group is cloned.
- World width `W = 2 · project([180, 0]).x · 100` (≈ 544.14; as built ≈ 541.33, see the notes). Clone the world group twice with `transform="translate(±W 0)"`. Result: copies at −W, 0 and +W. The `data-id` attributes repeat across copies, which is fine.
- **Remove `<title>`.**
- Export `setCountryState(svg, id, state)`, where `state` is `'hover' | 'correct' | 'missed' | 'wrong' | null`. It sets `data-state` on **every** element with that `data-id` (paths and circles, in all 3 copies). M3 uses the same function for green, amber and red (amber became red in M3). *(`countryState(svg, id)` reads it back, added in the post-M15 refactor.)*
- CSS styles `[data-state=…]`. Replace `:hover` with `data-state="hover"`, set through JS, so a hovered microstate circle also lights up its country outline.
- The seam: Equal Earth has curved edges, so ocean shows between copies near the poles. That's expected. Pacific islands near ±180° (Fiji, Kiribati, Tuvalu) now sit next to each other across the seam, which is the point of the wrap.

## 2. Microstates (auto by size)
- At render time, measure each country's largest ring in projected units (bounding-box max side, after ×100).
- **Candidate** if that size is under `MICRO_MAX` (start at 3 map units ≈ under ~8 px at 1× on a 1440 px window; tune by eye). Expect roughly 20–35 countries: Vatican, Monaco, San Marino, Liechtenstein, Andorra, Malta, Nauru, Tuvalu, Caribbean and Pacific islands, and similar. Log the list on start.
- Each candidate gets a `<circle data-id class="micro">` in `.microstates`, centred on the centroid of its largest projected ring. For island groups such as Kiribati, use the largest ring. *(Since `d49659d`, after M12: when the centroid falls outside that ring, the point farthest inside it is used instead.)*
- Circle radius is a **constant 10 screen px**. On every view change, set `r = 10 · unitsPerPx`. *(Since M15: 16 px when the main pointer is coarse, `microRadiusPx`.)*
- **Visibility by on-screen size** (`screenSize = size / unitsPerPx`):
  - Ring opacity fades from 1 to 0 as `screenSize` goes from 8 px to 16 px.
  - The circle stops taking clicks (`pointer-events: none`) once `screenSize ≥ 16 px`, so the real outline is clicked instead.
  - Implement this with one CSS custom property per circle, or by toggling a class. Avoid re-rendering the paths.
- Styling: thin stroke in the border colour, `fill: transparent` (still clickable through `pointer-events: all`), and `vector-effect: non-scaling-stroke`.
- Stacking: smaller countries' circles go on top. Overlaps at low zoom (e.g. the Vatican circle over Rome) are expected and accepted.
- Pure helper `selectMicrostates(countries, projection, maxSize)` → `[{ id, cx, cy, size }]`, unit-tested.

## 3. Viewport (`viewport.js`, pure)
State is `{ cx, cy, zoom }` in map units, plus the SVG's client size. No DOM access, so it can be tested in Node.
- `viewBox(state, clientW, clientH)` → `[x, y, w, h]`. At zoom 1, `h` = world height (≈ 263.46), and `w` follows the window's aspect ratio.
- `zoomAt(state, factor, pointMap)`: keeps the map point under the cursor fixed, then clamps zoom to `[1, 40]`.
- `panBy(state, dxMap, dyMap)`.
- `normalise(state)`: *(As built, these three also take `clientW, clientH`, and `viewport.js` adds `zoomAtCentre`, `panByPx`, `panByFraction`, `reset` and `mapToClient`.)*
  - **x:** wrap `cx` into `[−W/2, W/2)`.
  - **y:** clamp so the view never goes past the top or bottom of the world. If the view is taller than the world, centre it.
- `clientToMap(state, clientW, clientH, px, py)` → map point, and its inverse. Take the `meet` letterboxing into account (or switch to `preserveAspectRatio="none"` and always set the viewBox to the client aspect ratio. Recommended: simpler maths). *(As built: `none`; the inverse is `mapToClient`.)*
- `unitsPerPx(state, clientW, clientH)`.
- Apply with one `svg.setAttribute('viewBox', …)` per `requestAnimationFrame`, coalescing several events into one update.
- Re-apply on `resize`.

## 4. Input (`input-mouse.js`)
- **Wheel:** zoom towards the cursor with `factor = exp(−deltaY · 0.002)`. Handle `deltaMode` lines/pages. Trackpad pinch arrives as wheel + `ctrlKey`: same path, `preventDefault()`.
- **Drag:** `pointerdown` → `setPointerCapture`. Movement over **4 px** turns the gesture into a drag, and that suppresses the following click. Use `cursor: grab` / `grabbing`. *(As built: capture on the first move past 4 px, see the notes. Since M15 the module is mouse and pen only, and the click suppression lives in `js/map/click-suppressor.js` since the post-M15 refactor.)*
- **Buttons:** `+`, `−` (×1.5 around the view centre) and `⟲` reset (zoom 1, centred on 0°). Place them bottom-right, as real `<button>`s with `aria-label`s.
- **Keys:** `+`/`=`, `-`, `0` reset, arrow keys pan by 10% of the view.
- Hover: `pointerover`/`pointerout` on `[data-id]` → `setCountryState(id, 'hover')`. Never overwrite a non-hover state. *(As built: `pointerover` plus `pointerleave` on the SVG; touch never hovers since M15.)*
- The module only calls viewport functions and `hit-test`. It must not contain any view maths.

## 5. Hit-testing (`hit-test.js`)
`hitTest(event, svg, viewState, projection)` → `{ id | null, lonLat | null }`
- `id`: `event.target.closest('[data-id]')?.dataset.id`. Circles and paths share `data-id`, so no extra lookup is needed. *(Now `countryIdAt(event.target)` from `render.js`, which looks only at country paths and microstate circles, `COUNTRY_ELS`.)*
- `lonLat`: client → map point. Wrap x into the middle copy (`[−W/2, W/2)`), divide by 100, negate y, then `projection.invert`.
  - A click in the ocean outside the Equal Earth outline (e.g. near the poles at the seam) gives `lonLat: null`.
  - Check this by testing `|λ| ≤ 180` and `|φ| ≤ 90` after inverting.
- `main.js` dispatches `countryclick` on the SVG with `detail: { id, lonLat }`. An ocean click has `id: null`. M3's mode listens for this.

## 6. Distance (`js/geo/distance.js`, pure)
- `haversineKm(a, b)`, with Earth radius 6371 km. *(Exported as `R` since the post-M15 refactor, with `rad`, `inRing` and `isSplitEdge`.)*
- `pointInCountry(lonLat, polygons)`: even-odd ray casting over all rings in lon/lat. Holes work automatically. Rings are already split at ±180°.
- `distanceToBorderKm(lonLat, polygons)`:
  - Returns 0 if the point is inside the country.
  - Otherwise returns the minimum over every ring segment of the **great-circle distance from the point to the segment**: cross-track distance when the projection falls within the segment (along-track clamp), else the distance to the nearer endpoint.
- Speed: up to ~800 KB of points per click is fine (well under 1 ms per country). Add a bounding-box pre-check only if profiling says so.
- Ignore the artificial ±180° split edges (Russia, Fiji) when measuring. Skip segments where both ends have `|lon| = 180`.

## 7. Debug readout (`debug.js`)
- Turned on by `?debug` in the URL. Imported lazily, so normal play loads nothing extra.
- A small fixed panel showing: hovered id, the last click's `id · name · lon, lat`, zoom level, and the microstate count. *(Later milestones added the current target and seed (M3), timer and Clear save (M4), settings (M5), choices (M7), Clear stats (M11) and the `window.__geogame` hook for the specs (M9).)*
- **Target picker:** a `<select>` of all 198 countries. After a click it shows `distanceToBorderKm(click, target)`, e.g. `Target FRA · 412 km`, or `inside` when the click is in the target. This tests M3's feedback by hand.

## 8. Tests (`node --test`)
- **viewport:**
  - `zoomAt` keeps the anchor point fixed.
  - Zoom is clamped to [1, 40].
  - `normalise` wraps `cx` (e.g. `W/2 + 10` → `−W/2 + 10`).
  - The y clamp holds at zoom 1 and zoom 40.
  - `clientToMap` ∘ its inverse is the identity.
- **distance:**
  - Haversine London–Paris ≈ 344 km (±2).
  - Inside a square → 0.
  - Point due north of a horizontal edge ≈ the latitude difference in km.
  - Point beyond a segment's end uses the endpoint distance.
  - Using real data: a point in Paris to Germany is roughly 250–450 km. Rome to VAT is under 5 km. A point inside FRA to FRA is 0.
  - The Fiji ±180 split edge isn't counted.
- **microstates:**
  - VAT, MCO, SMR, NRU and TUV are selected.
  - FRA, RUS and BRA are not.
  - The count is in a sane range (10–50).

## Acceptance checklist
- [x] Wheel zoom stays anchored under the cursor. The buttons and keys work. Zoom stops at 1× and 40×.
- [x] Dragging east or west forever wraps with no seam jump. Dragging north or south stops at the edge of the world.
- [x] A drag never counts as a click. A tap without movement does.
- [x] Hovering a country (any copy) or its microstate ring highlights it. No name tooltip appears.
- [x] At 1×, rings are visible around microstates and clicking inside a ring selects that country. Zoomed in on Italy, the Vatican ring has faded and the outline itself is clickable. *(As built: the Vatican's ring never fades, as it is ~1 px even at 40×; larger microstates such as Malta fade. See the notes.)*
- [x] `?debug`: clicking anywhere shows the correct id and lon/lat (spot-check London ≈ −0.1, 51.5). Clicks across the seam give the same lon/lat as the matching spot in the middle copy. The target distance looks right. *(The seam case is covered by `tests/hit-test.test.mjs` rather than a browser click.)*
- [x] Ocean clicks give `id: null`. Clicks outside the Equal Earth shape give `lonLat: null`. No errors in either case.
- [x] Smooth on a mid-range laptop at 40× (no visible jank while dragging).
- [ ] `node --test` passes. No console errors in Chrome or Firefox. *(`node --test` and Chrome yes; Firefox not checked by hand, see the notes.)*

## Suggested commit order
1. `distance.js` + tests (pure, nothing else depends on it).
2. `viewport.js` + tests.
3. Render: world group, classes instead of ids, remove `<title>`, `setCountryState` + JS hover.
4. Wrap: 3 copies. Wire the viewport with fixed buttons and keys.
5. `input-mouse.js`: wheel zoom, drag with click suppression.
6. `hit-test.js` + `countryclick` event.
7. Microstates: `selectMicrostates` + tests, circles, constant radius, fade and pointer-events switch.
8. `debug.js` readout + target distance. README: mention `?debug`. Tick the checklist.

## Out of scope (M3+)
The game loop, names prompt, 3 tries, red/green/amber flow (only the `setCountryState` hook exists), timer, score, saving, touch gestures, more projections, labels.
