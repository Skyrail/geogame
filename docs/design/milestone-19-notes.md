# Milestone 19: as-built notes

Companion to `design/milestone-19.md` (the brief; treat this milestone as ✅ Done). Commits: 1 compact v2 format and `decodeMap`, 2 the 1:10m data, 3 capitals and microstates, 4 render speed-ups, thinning and specs, 5 docs.

## Results
- `data/countries.json`: **1.4 MB → 0.64 MB** in step 1 (same geometry, version 2); **1.43 MB** with the 1:10m data at 0.008° (195,290 points; 1.80 MB and 253,387 points at 0.005°). Budget 2.5 MB; the build fails above it.
- `node --test`: **496** passing (482 before M19). `npm run e2e` and `npm run e2e:dist`: **220** passing (216 before; new: `map-detail.spec.mjs` 4).
- Island counts (polygons), 1:50m → 1:10m: Maldives 1 → 176, Kiribati 4 → 35, Marshall Islands 1 → 22, Fiji 11 → 41, Bahamas 15 → 44, Tonga 3 → 10, Micronesia 2 → 20, Tuvalu 1 → more, Samoa 2 → 2 (its two big islands were already there).

## Performance
Measured on the dev machine, 1280 × 720, median of 7 runs (own Playwright script, plain page):

| | 1:50m | 1:10m, 0.005° | **1:10m, 0.008° (shipped)** | ratio |
|---|---|---|---|---|
| first render (navigation → first country drawn) | 129 ms | 175 | **162** | 1.26× |
| projection switch | 53 | 100 | **74** | 1.39× |
| centre switch | 55 | 95 | **88** | 1.61× |
| pan/zoom frame | 16.3 | 16.5 | 16.3 | 1.0× (vsync-bound) |

- **The 1.5× budget is met for first render and the projection switch, missed for the centre switch (1.6×)**, and every ratio is higher under Playwright's runner (1.7×, 1.9×, 2.1×). Beyond thinning to 0.008° (the brief's fallback) the remaining cost is the SVG path data itself (3.7 M characters, three world copies). A level-of-detail scheme would fix it and is out of scope.
- Speed-ups that did land (before → after, render of the whole map): `labelAnchors` memoised (it ran three times per render), "largest ring" looks at the 4 biggest polygons by lon/lat box instead of all of them, the label's inner point is found on a ring thinned to ~300 points (checked against the real ring), and the Name-the-country guess labels are made on demand instead of 198 × 3 hidden texts up front. Render 104 → 61 ms and labels 46 → 1 ms at 0.005°.
- `e2e/map-detail.spec.mjs` guards against **regressions** from the shipped figures (40% slack, each time divided by a loop timed beside it so a busy machine cancels out), not against the 1:50m ones; its header holds the table.

## Data decisions
- 16 features are new in 1:10m, one more than the brief said. Merged: Baikonur → Kazakhstan; Akrotiri, Dhekelia and the U.N. buffer zone → Cyprus; USNB Guantanamo Bay → Cuba. Scenery: the eight in the brief plus **Gibraltar, Bir Tawil and the U.S. Minor Outlying Islands** (none is one of the 198, none was on the 1:50m map). `SCENERY` in `tools/country-list.mjs` lists every non-country feature, old and new; the build fails on anything not in the allowlist, `MERGES` or `SCENERY`.
- Names, iso2 codes and subregions of the 198 are unchanged (checked against the previous file).
- No island ring is dropped; holes under 0.0005 deg² still are.

## Changes outside the data
- **`TOUCH_KM` 5 → 2** (`js/geo/nearby.js`). At 1:10m Little and Big Diomede (4 km apart) made Russia and the USA "touch", which would have turned Russia into a "neighbour" in Easy and "X km out". With 2 km only `BHR–QAT` (the Hawar islands) and `ESP–MAR` (Ceuta and Melilla, a real land border) newly touch, and `ITA–MCO`, which was never a border, no longer does. 52 of 198 nearest-6 lists changed, almost all at the sixth place (more islands count).
- **Vanuatu is no longer a microstate** (its largest island is bigger at 1:10m); the other 32 are unchanged. The list is pinned in `tests/microstates.test.mjs`.
- **Capitals:** every dot is inside its country or within 15 km of the coast (a new unit test). No override was only a nudge (`SAH` and `NRU` have no source row), so `capital-overrides.mjs` and `capitals.json` are unchanged.
- Readers go through `decodeMap` (`main.js`, `tests/helpers/data.mjs`, `e2e/helpers.mjs`, the flag and capital tools). `e2e/helpers.mjs` `loadCountries` now decodes in Node, because the decoder isn't available inside `page.evaluate`.

## Tests changed
- `tests/stitch.test.mjs`: the pinned distances and the Fiji and Anadyr points are the 1:10m values (Fiji ↔ Kiribati 1803 → 1092 km, Kiribati ↔ NZ 3739 → 447 km, because their far-flung islands now count; Russia ↔ USA 87 → 44 km at 0.008°).
- `tests/nearby.test.mjs`: NZ ↔ Portugal "over 15,000 km" is now "over 14,000" (the Antipodes Islands count); the Russia speed test's limit went 150 → 400 ms (it measures 90 ms alone, but the suite runs files in parallel).
- `tests/map-data.test.mjs` is new (encoding, version, ids, size, island counts, merges, scenery, capitals).

## Known gaps
- `SAH` (Western Sahara) fails a point-in-polygon test for Laayoune and for points a little inland; it did before M19 too (the outline test, not the drawing), so it's exempt in the capital test.
- The centre switch is 1.6× (see above). Level-of-detail is the real fix.

## Acceptance checklist
- [x] Built from Natural Earth 1:10m, ≤ 2.5 MB, version 2 (unit)
- [x] Island nations keep their islands and shapes (unit + spec + look at Tonga at high zoom)
- [x] 1:10m-only features merged or scenery; unknown ones fail the build (unit; the failure path by reading)
- [x] Capital dots sit inside their countries (unit)
- [ ] Render, projection switch, centre switch and pan/zoom within 1.5× of today: **met for render and projection (plain page); centre 1.6×; all higher in the runner** (see Performance)
- [x] No seams at the antimeridian in any projection or centre (spec)
- [x] Saves from before still load and Continue (spec)
- [x] `node --test`, `npm run e2e` and `npm run e2e:dist` pass
