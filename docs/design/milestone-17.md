# Milestone 17: More projections and a centre country

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design (the "More projections" and "Centre country" decisions) and `design/milestone-16.md` for the milestone before this one.

**Status: 📝 Planned (brief written, questions settled).**

## Goal
Players choose how the world is drawn:
- **Projection:** Equal Earth (default), Mercator or Winkel Tripel.
- **Centre country:** the map is centred on a chosen country's longitude, so places far from Greenwich (Japan, Australia, New Zealand) lose the edge shear. Default: none (Greenwich).

Both are chosen on the start card or mid-game from a map button. They are remembered between visits, and they never change scoring.

## Starting point
- `js/map/projections/equal-earth.js` is the only projection: `{ name, project([lon, lat]) → [x, y], invert([x, y]) → [lon, lat] }`, unit-sphere units, y up.
- **Equal Earth is hard-wired** in two places. `js/map/viewport.js` computes the world size `W`/`H` from it as module constants. `js/main.js` imports it and passes it to `renderMap`, `renderLabels`, `hitTest`, `countryBox`, `regionFrame` and `setCapitalMarker`.
- `data/countries.json` follows Natural Earth: rings are **cut at ±180°** (Russia, Fiji, Antarctica, the USA's Aleutians, Kiribati and others). `distance.js` ignores those artificial edges.
- `REGION_FRAMES` in `region-view.js` are lon/lat boxes; `frameToBox` samples them through the projection and is wrap-aware.
- Settings and prefs live in `js/settings.js`: `DEFAULT_SETTINGS`, `normaliseSettings`, `describeSettings`. `bestKey` is in `js/stats.js`; prefs are in `store.js` (`geogame.v1.prefs`) and are included in M13's export.
- The map has 3 world copies (east–west wrap), microstates chosen by projected size, labels (M8), capital dots (M12) and touch input (M15).

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site. Equal Earth with no centre country must look and play exactly as now, so **the existing specs stay unchanged**.
- Projections stay pure modules with the shared interface and round-trip tests.
- One numbered step = one commit, with its tests.

## Decisions
| Topic | Decision |
|---|---|
| Projections | `equal-earth` (default), `mercator`, `winkel-tripel`. The labels are "Equal Earth (true sizes)", "Mercator (true shapes)" and "Winkel Tripel (balanced)". Natural Earth was considered and dropped. |
| Mercator | Latitude clamped to ±85°, so most of Antarctica (scenery only) is cut off. Closed-form inverse. Straight sides, so the wrap is seamless. |
| Winkel Tripel | The forward formula is standard. There's no closed-form inverse, so `invert()` uses a 2D Newton solve on (λ, φ), started from an equirectangular guess, stopping at \|Δ\| < 1e-9 or after 25 iterations. It returns `null` outside the outline, and must stay robust at the poles and the ±180° edges. |
| Where to choose | **Start card:** a "Map" row in Options with the three projections and a **Centre on** button showing the current choice ("Greenwich" or the country). **Mid-game:** a map button (globe icon) in the control column opens a small popover with the same choices. Both are keyboard accessible, and Esc closes the popover. |
| Centre picker | A searchable list: a filter box over all 198 countries (Medium's matching: substring, accents, alt names), with **None (Greenwich)** pinned at the top. Used by both the start card and the popover. |
| Timer while choosing | Opening the popover mid-game pauses the timer and countdown, like the pause menu, and closing it resumes them. A change applies straight away. |
| Remembered | `projection` and `centre` are **prefs only**: saved in `geogame.v1.prefs` (and so in M13's export), but not in a game's save, not in `bestKey` and not in the settings line. Continue uses the current prefs. Unknown values fall back to the defaults. |
| Switching mid-game | Re-render the map with the new projection or centre, then re-apply all board state: country states, highlight, target, outside-region grey, capital dot and labels. Keep the camera on the same lon/lat at an equivalent zoom. Progress, tries and timers are untouched. |
| World size | `W`/`H` come from the active projection (extent at lon ±180 and lat ±90, or ±85 for Mercator). `viewport.js` takes them as state or an argument instead of module constants. |
| Centring | A wrapper `centred(projection, lon0)` keeps the same interface: it projects `[wrap(lon − lon0), lat]`, and `invert()` adds `lon0` back. Everything downstream takes it like any projection. `lon0` is the centroid longitude of the country's largest polygon. **Reset** (button, key `0`) goes to x = 0, which *is* the chosen centre. |
| The ±180° cut | Centring moves the seam to `lon0 ± 180°`, and Natural Earth's ±180° cuts would show as stray lines through Chukotka, Fiji and Antarctica. So `tools/build-map.mjs` **stitches** each country's ±180° pieces back into whole rings, with longitudes unrolled past ±180°. A pure runtime cutter (`js/map/seam.js`) then splits rings at the real seam for drawing, for every `lon0`, including 0. Antarctica's pole-enclosing ring is closed along the bottom edge. Geo code (point-in-polygon, distance, nearby) treats unrolled longitudes correctly by testing `lon`, `lon ± 360`. |
| Region frames | `REGION_FRAMES` stay lon/lat boxes; `frameToBox` and automatic frames work through the centred projection, wrap-aware as now. |
| URL overrides | `?projection=mercator&centre=JPN` override the prefs for that page load without saving them. They're for specs and sharing a view. |
| Debug | The `?debug` panel shows the projection and centre; `__geogame.view()` returns `{ projection, centre }`. |

## Deliverables
```
js/map/projections/mercator.js, js/map/projections/winkel-tripel.js   // NEW
js/map/projections/index.js       // NEW: PROJECTIONS table, centred(projection, lon0)
js/map/seam.js                    // NEW, pure: cut stitched rings at a seam longitude
js/map/viewport.js                // CHANGED: world size from the projection
js/map/region-view.js, js/map/render.js, js/map/labels.js, js/map/hit-test.js   // CHANGED where they assume Equal Earth or ±180° cuts
js/geo/distance.js, js/geo/nearby.js   // CHANGED: unrolled longitudes
tools/build-map.mjs               // CHANGED: stitch ±180° pieces (data/countries.json regenerated)
js/settings.js, js/store.js       // CHANGED: projection and centre prefs
js/ui/map-menu.js                 // NEW: map button + popover, shared centre picker
js/ui/game-panel.js, index.html, css/main.css   // CHANGED: start card Map row, map button
js/main.js, js/debug.js           // CHANGED: active projection, rebuildMap(), URL overrides
tests/mercator.test.mjs, tests/winkel-tripel.test.mjs, tests/seam.test.mjs, tests/projections.test.mjs   // NEW
e2e/projections.spec.mjs, e2e/centre.spec.mjs   // NEW
README.md
```

## Steps
1. **World size from the projection.** Remove Equal Earth from `viewport.js`'s constants; pass the world size in. No behaviour change; the full suite passes.
2. **Active projection plumbing.** `projections/index.js` (table, `centred`), one active projection in `main.js` used everywhere, and `rebuildMap()` that re-renders and re-applies board state and camera. Add the `?projection` / `?centre` overrides (Equal Earth only for now). Unit tests: `centred` round trip, `lon0` wrap.
3. **Mercator.** Module + tests: round trip on a grid (lat ±84), known values, extent, `invert` outside the clamp → `null`.
4. **Winkel Tripel.** Module + tests: round trip within 1e-6° on a 5° grid including the edges and ±89°, extent, `null` outside the outline, convergence count bounded.
5. **Stitch and cut.** The `build-map.mjs` stitching (regenerate the data; the data tests still pass, and a new one checks there are no ±180° split edges left except Antarctica's pole ring), `seam.js` with unit tests (rings crossing the seam, holes, a pole ring, `lon0` = 0 giving the same outlines as before), and the geo changes with tests on Russia, Fiji and Kiribati (distance and point-in-polygon across 180°).
6. **Choosing: start card and popover.** Prefs, the Map row, the map button and popover with the shared centre picker, the timer pause, and wiring to `rebuildMap()`. Unit tests: prefs round trip, normalising bad values, not in `bestKey` or `describeSettings`.
7. **Specs.** `e2e/projections.spec.mjs`: switch each projection from the start card and mid-game; country paths change, progress, tries, colours and the target survive; a correct click still scores on Mercator and Winkel Tripel; the choice is remembered after a reload; the popover pauses the timer. `e2e/centre.spec.mjs`: centre on Japan (`?centre=JPN`); Japan is near x = 0; Reset returns there; Greenland is drawn without stray lines (no path segment longer than half the world width); a click on New Zealand scores. Plus a touch-project check of the popover on a phone layout.
8. **Docs.** README, `first-steps.md` (M17 row, Map section, file layout, remove the two items from Later), `design/milestone-17-notes.md`.

## Acceptance checklist
- [ ] Equal Earth with no centre behaves exactly as before (existing specs unchanged)
- [ ] Mercator and Winkel Tripel round-trip and hit-test correctly (unit + spec)
- [ ] Switching projection or centre mid-game keeps all progress and board state (spec)
- [ ] Centring on any country draws no stray seam lines; Reset returns to the centre (unit + spec)
- [ ] Distance and nearby results are unchanged after stitching (unit)
- [ ] Projection and centre are remembered, exported with prefs, and never affect bests or the settings line (unit + spec)
- [ ] The popover works with mouse, keyboard and touch, and pauses the timer (spec)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass
- [ ] All three projections, centred on Japan and on Greenwich, look right at 1280 × 720 and on a phone (look)

## Known quirks (accepted)
- Mercator inflates high latitudes, so northern countries are easier to click. Bests are shared across projections by choice.
- Mercator hides Antarctica south of 85°S (scenery only).
- Centring uses a single longitude, so a centre country that spans a lot of longitude (Russia, the USA) centres on its centroid, not its middle.
- Microstate click circles are chosen by projected size, so the set can differ slightly between projections.

## Out of scope (later)
A rotatable globe (orthographic), latitude centring or a tilted view, other projections, per-region automatic centring, separate bests per projection.
