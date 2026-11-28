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

## Not done / not verified
- `e2e/centre.spec.mjs` was folded into `projections.spec.mjs` (Japan near the middle, no long Russia segment); no spec for Reset, a New Zealand click, or the touch/phone popover layout.
- `npm run e2e:dist` and the visual check of all projections on a phone were not run.
- README and the `first-steps.md` M17 row / file layout are not updated.
