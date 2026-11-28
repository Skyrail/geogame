# Milestone 2: outcome notes

Status: **done** (signed off). Written after the build, alongside `design/milestone-2.md`.

## Deviations from the brief
| Topic | Brief | Built | Why |
|---|---|---|---|
| `MICRO_MAX` | 3 map units | **2** (`render.js`) | 3 gave 44 circles (expected 20–35). 2 gives 34 (33 with today's data) and still includes VAT, MCO, SMR, NRU, TUV. Tune by eye. |
| Pointer capture | on `pointerdown` | on **first move past 4 px** | Capturing on `pointerdown` makes Chrome retarget a plain tap's `click` to the `<svg>`, so hit-testing loses the country element. |
| World size | ≈ 544.14 × 263.46 | **541.33 × 263.47** | Real Equal Earth extent (aspect ≈ 2.054). Tests check the aspect ratio. |
| Map data | 1:50m, 0.02° | **1:50m, 0.005°** | Smoother coasts at 40×. 80,499 points, 1.37 MB raw (0.48 MB gzipped; 1.41 MB raw once M3 added `subregion`). Drag at 40× measured ~8 ms/frame. |
| Vatican fade | ring fades when zoomed in | **never fades** | VAT is ~0.01 map units wide, so it is ~1 px even at 40×. Its ring stays visible and clickable at every zoom. Larger microstates (e.g. Malta) fade around 20–25×. |

## Decisions
- Staying on Natural Earth 1:50m. Not a map-detail game, so 1:10m (2.9 MB at 0.01°, ~3× the vertices with 3 world copies) is not worth it. Sizes measured: 1:50m@0.02° 0.8 MB, 1:50m@0.005° 1.4 MB, 1:10m@0.02° 1.8 MB, 1:10m@0.01° 2.9 MB, 1:10m@0.005° 4.4 MB.
- `view` controller lives in `main.js` (`state`, `size()`, `set()` coalesced per animation frame, `onChange()`). It falls back to the window size if the SVG has zero height on first paint.

## Verified in the built-in browser (Chrome-based)
Wheel zoom anchor drift ≈ 0; zoom clamps at 1× and 40×; east–west wrap; south pan stops at the world edge; drag fires no `countryclick` and a tap does; no `<title>` elements; `?debug` shows 34 microstates; a UK click gave GBR with sensible lon/lat and distance.

## Not verified by hand
Firefox; clicks in the left/right world copies (covered by `tests/hit-test.test.mjs`, not by a browser click); a visual check for gaps or overlaps along shared borders after the 0.005° simplification.

## For M3
Listen for `countryclick` on the `<svg>` (`detail: { id, lonLat }`; ocean click has `id: null`; outside the Equal Earth outline `lonLat: null`). Use `setCountryState(svg, id, 'correct' | 'missed' | 'wrong' | null)` for colours (`countryState(svg, id)` reads one back since the post-M15 refactor). `distanceToBorderKm` is ready in `js/geo/distance.js`. Run tests with `node --test` (not `node --test tests/` on Node 22).
