# Milestone 19: Detailed map data (Natural Earth 1:10m)

Build brief for an LLM coding agent. Read `design/first-steps.md` (the "More detailed map data" item in Later, and the Data section), `design/milestone-1.md` (the map build) and `design/milestone-17.md` (projections, centre and re-rendering).

**Status: 📝 Planned (brief written, questions settled).**

## Goal
Sharper country outlines everywhere. Small island nations (Polynesia, Micronesia, the Caribbean) keep their real shapes and all their islands instead of showing as shapeless dots. Gameplay is unchanged.

## Starting point
- `tools/build-map.mjs` reads `tools/source/ne_50m_admin_0_countries.geojson`, simplifies every ring at `TOLERANCE = 0.005`°, drops island rings under `MIN_RING_AREA = 0.005` deg² (except a country's largest) and holes under a tenth of that, rounds to 3 decimals, and writes `data/countries.json` (`{ version: 1, source, countries, territories }`, ≈ 1.4 MB, 80,499 points, 482 KB gzipped).
- Readers of `data/countries.json`: `js/main.js` (`loadJson`), `js/map/render.js`, `js/map/seam.js`, `js/regions.js`, `js/names.js`, `tests/helpers/data.mjs`, `e2e/helpers.mjs`, and the tools (`build-capitals.mjs`, `capital-overrides.mjs`, `check-flags.mjs`, `fetch-flags.mjs`, `build-site.mjs`).
- `render.js` draws three world copies as SVG paths and re-renders on a projection or centre change (M17). Microstates are chosen by largest-ring size (`MICRO_MAX = 2` map units).
- Capital dots already come from Natural Earth 1:10m populated places.

## Trial run (2026-11-29, 1:10m admin-0 from natural-earth-vector)
| Build | Points | Plain JSON | Compact (see Decisions) | Compact, gzipped |
|---|---|---|---|---|
| Today, 1:50m | 80,499 | 1.4 MB | — | — |
| 1:10m, 0.005°, islands dropped as today | 241,068 | 4.2 MB | — | — |
| **1:10m, 0.005°, no island dropping** | **253,175** | 4.4 MB | **1.87 MB** | **674 KB** |
| 1:10m, 0.01°, no island dropping | 170,572 | 3.0 MB | 1.33 MB | 497 KB |

Island counts, today → 1:10m at 0.005° with no dropping: Tonga 3 → 10 polygons, Kiribati 4 → 35, Marshall Islands 1 → 22, Fiji 11 → 41.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site. `data/countries.json` stays committed.
- **Size budget: `data/countries.json` ≤ 2.5 MB** (the build fails above it).
- No new save version; saves, bests and history are unchanged (they hold country ids, not geometry). The 198 playable countries and their ids don't change.
- Every mode, option, projection and centre behaves as before. One numbered step = one commit, with tests and specs.

## Decisions
| Topic | Decision |
|---|---|
| Source | **Natural Earth 1:10m admin-0 countries, everywhere**, countries and scenery territories alike. The source file goes in `tools/source/` beside the others; `SOURCE_LABEL` names it and its version. |
| Simplification | Keep **0.005°** Douglas–Peucker. **No island dropping**: every island ring is kept. Tiny holes are still dropped. |
| File format | Plain `[lon, lat]` decimals can't fit 1:10m in the budget, so **`version: 2`** stores each ring as a flat array of integers in thousandths of a degree, **delta-encoded** (first point absolute, then differences). Same precision as today (3 decimals). A small pure decoder, `js/map/data.js` (`decodeMap(json)`), turns it back into today's in-memory shape, so nothing downstream changes. The decoder also accepts `version: 1` (tests and old copies). |
| New 1:10m features | 1:10m has 15 features 1:50m doesn't split out. **Leases, bases and buffer zones merge into the country that holds them on today's map**: Baikonur → Kazakhstan; Akrotiri, Dhekelia and the U.N. Buffer Zone → Cyprus (as Northern Cyprus already does); USNB Guantanamo Bay → Cuba. **Disputed or unclaimed spots become non-clickable scenery**, as Siachen already is (the app takes no side): Southern Patagonian Ice Field, Brazilian Island, Spratly Islands, Scarborough Reef, Bajo Nuevo Bank, Serranilla Bank, Coral Sea Islands, Clipperton Island. The build **fails on any unlisted new feature**, so a source update can't slip one in. |
| Microstates | Same rule (`MICRO_MAX`). Click circles stay as they are. If the list of microstates changes, the brief's notes record which and why; it shouldn't, since largest rings barely move. |
| Capitals | Re-check every capital dot against the new outlines (now the same scale). Remove any `capital-overrides.mjs` `lonLat` that only existed to nudge a dot inside a 1:50m outline. |
| Performance | About three times today's points. Measure before and after (Chromium, 1280 × 720 and the phone project): first render, a projection switch, a centre switch, and a pan/zoom frame. **Budget: no more than 1.5× today's times.** If it's over, raise the tolerance (0.008° gives ≈ 195k points) and record the numbers in the notes; a level-of-detail scheme is out of scope. |
| Tests that pin geometry | Unit tests or specs that pin a point count, a distance ("X km out") or a pixel position may change; update them to the new values and list each in the notes. Rule-based checks are preferred to pinned numbers. |

## Deliverables
```
tools/source/ne_10m_admin_0_countries.geojson   // NEW source (ne_50m_… can go once the build no longer uses it)
tools/build-map.mjs                  // CHANGED: 1:10m, no island dropping, version 2 compact output, size check
tools/country-list.mjs               // CHANGED: new MERGES; SCENERY list for the new 1:10m features
js/map/data.js                       // NEW, pure: decodeMap (v1 and v2)
js/main.js, tests/helpers/data.mjs, e2e/helpers.mjs, tools/*.mjs   // CHANGED: read through decodeMap
data/countries.json                  // REGENERATED
tools/capital-overrides.mjs, data/capitals.json   // CHANGED only if a nudge is no longer needed
tests/map-data.test.mjs              // NEW; plus any updated geometry tests
e2e/map-detail.spec.mjs              // NEW
README.md
```

## Steps
1. **Compact format and decoder.** `decodeMap` (v1 and v2) and an encoder in `build-map.mjs`; every reader goes through `decodeMap`. Regenerate from the **1:50m** source with today's settings: decoded geometry equals the old file exactly. Unit tests: v2 round-trip, v1 passthrough, empty and single-ring cases. All existing tests and specs pass untouched.
2. **1:10m data.** Switch the source, drop island dropping, add the merges and the scenery list, fail on unknown features, fail over 2.5 MB. Regenerate. Unit tests (rule-based, `tests/map-data.test.mjs`): 198 countries with the same ids; size under budget; Tonga, Kiribati, Marshall Islands, Fiji, Samoa, Tuvalu and the Bahamas each have more polygons than on the 1:50m map; Kazakhstan contains Baikonur and Cyprus the bases and buffer zone; no scenery overlaps a playable country.
3. **Capitals and microstates.** Unit test: every capital dot lies inside its country (or within its microstate circle). Remove nudges that are no longer needed; regenerate `capitals.json` if anything changed. Unit test: the microstate list is as expected.
4. **Performance check.** `e2e/map-detail.spec.mjs`: times for first render, projection switch, centre switch and a pan/zoom frame, compared with figures recorded from step 1's build, within the 1.5× budget. Also: Tonga and Kiribati are clickable on several islands; the antimeridian countries (Fiji, Kiribati, Russia) draw without seams in every projection and centre. Fix any pinned geometry in existing tests. `npm run e2e:dist` passes (the build ships the new data). A quick look in the built-in browser at the Pacific and the Caribbean at high zoom.
5. **Docs.** README (data source, size), `first-steps.md` (M19 row, Data section, file layout, remove the item from Later), `design/milestone-19-notes.md` (sizes, timings, changed tests, any microstate or capital change).

## Acceptance checklist
- [ ] `data/countries.json` is built from Natural Earth 1:10m, ≤ 2.5 MB, version 2 (unit)
- [ ] Island nations keep all their islands and shapes (unit + spec + look)
- [ ] 1:10m-only features are merged or scenery as listed; unknown ones fail the build (unit)
- [ ] Capital dots sit inside their countries (unit)
- [ ] Render, projection switch, centre switch and pan/zoom are within 1.5× of today (spec)
- [ ] No seams at the antimeridian in any projection or centre (spec)
- [ ] Saves, bests and history from before still load and Continue (spec)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass

## Known quirks (accepted)
- The data file is ≈ 1.9 MB (≈ 0.7 MB over the wire with gzip), up from 1.4 MB.
- More detailed coasts mean "X km out" distances can shift by a few kilometres from before.

## Out of scope (later)
Level-of-detail switching by zoom, a binary or TopoJSON-style shared-border format, latitude centring and other projection extras, changing the microstate rule.
