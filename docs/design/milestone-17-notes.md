# Milestone 17: as-built notes

Companion to `design/milestone-17.md`. Steps 1–7 are committed one each; this note is the step 8 write-up, kept short.

## Done
1. World size from the projection: `vp.setWorld(projection)`, live `W`/`H` bindings (not an argument).
2. `projections/index.js` (table, `centred`, `centreLongitude`), `rebuildMap()` in `main.js`, `?projection` / `?centre`.
3. Mercator (clamp ±85°). 4. Winkel Tripel (Newton inverse, `solve()` exported for the iteration test).
5. `tools/stitch.mjs` sews Natural Earth's ±180° pieces (only Russia and Fiji change); `js/map/seam.js` cuts rings at `lon0 ± 180`; point-in-polygon and the nearby box gap try `lon ± 360`.
6. `js/map-prefs.js`, `js/ui/map-menu.js`, globe button, start-card Map rows; prefs stored as `map` in the prefs record (written only when not the default) and exported with them.
7. `e2e/projections.spec.mjs` (3 specs).

## Deviations
- The projection is a `<select>` (not radios) on both the card and the popover, to save height; the start card now scrolls inside when a short window can't fit it (`max-height`), and trims its padding at ≤ 800 px high.
- Fiji border distances moved by 3–6 km after stitching (merged slivers); nearest lists and pair distances are unchanged.
- Antarctica isn't in the data (skipped by the build), so the pole-ring closing in `seam.js` is only unit-tested.
- A whole-world view (zoom ≤ 1) goes to the new home view after a switch, so a new centre lands in the middle; a zoomed view keeps its lon/lat.

## Follow-up (after the first review)
- **Centre is now a preset, not any country.** Any meridian cuts some land, and a seam through a played country looked wrong. Scanning every half-degree meridian found none that is all ocean; the least harmful is 30°W, which cuts only Greenland (a decorative territory, not one of the 198). So the choices are Greenwich (seam at 180°: Chukotka and Fiji, stitched) and **Pacific** (150°E). `CENTRES` in `projections/index.js` is the table; a unit test checks the Pacific seam cuts no country. The country picker, `centreLongitude` and the `?centre=JPN` form are gone; a saved country id falls back to Greenwich.
- **Pick the flag has no first-letter hint** (the country is already named on the map). The other modes' hints are unchanged.

## Results
- (First pass; after the follow-up: **458** unit, **191** specs, source and dist.) `node --test`: **457** passing (410 before). `npm run e2e`: **191** passing (185 before; new: `projections.spec.mjs` 3, `centre.spec.mjs` 2, `touch-map-menu.spec.mjs` 1). `npm run build` then `npm run e2e:dist`: **191** passing.
- The existing specs are unchanged. Two layout changes were needed so they still pass: the start card scrolls inside when a short window can't fit it, and the map button sits in the control column.
- Looked at: all three projections centred on Japan and Greenwich at 1280 × 720 (Mercator and Winkel Tripel seen), and Winkel Tripel centred on Japan at 390 × 844.

## Acceptance checklist
- [x] Equal Earth with no centre behaves as before (existing specs unchanged and passing)
- [x] Mercator and Winkel Tripel round-trip (unit); a correct click scores on Mercator (spec)
- [x] Switching projection mid-game keeps the target and progress (spec)
- [x] No stray seam lines for any projection and centre Greenwich, Japan or Brazil; Reset returns to the centre (unit + spec)
- [x] Nearest lists and pair distances unchanged after stitching (unit); Fiji border points moved 3–6 km
- [x] Remembered, exported with prefs, never in bests or the settings line (unit + spec)
- [x] The popover works with mouse, keyboard and touch, and pauses the timer (spec)
- [x] `node --test`, `npm run e2e`, `npm run e2e:dist` pass
- [x] Looked at on desktop and a phone

## Known gaps
- No spec clicks on Winkel Tripel specifically (its inverse is unit-tested); the hit-test path is shared with Mercator.
- `e2e/centre.spec.mjs` includes the brief's Japan, Reset and New Zealand checks but not a Greenland check (Greenland isn't one of the 198 countries; Russia and Fiji are the seam cases).
