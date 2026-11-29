# Milestone 22: Explore

Build brief for an LLM coding agent. Read `design/first-steps.md` (the "Explore mode" item in Later, File layout), `design/milestone-12.md` (capital dots), `design/milestone-18.md` (labels) and `design/milestone-20.md` (topic overlay, docks, themes).

**Status: 📝 Planned (brief written, questions settled).**

## Goal
A no-pressure way to browse the map. **Explore** is a fourth tile on Pick a topic. It opens straight onto the map with country names on: click or tap a country to see a card with its flag, name, other names, capital (with its dot), region and nearby countries. There are no questions, tries, timer, countdown or score, and nothing goes into stats, bests or saves. You can switch the region, toggle names and capital dots, and jump from a card into a game for that country's region.

## Starting point
- `js/ui/topic-overlay.js`: three tiles from `TOPICS` (`js/settings.js`), each with `topicTileLine` (`js/setup-rows.js`), and the saved-game strip.
- `js/ui/setup-dock.js`: the setup dock with rows that open menus (Region with counts from `regionOptions`), and the region preview on the map (`setRegionInside`, `setOutsideRegion`, `homeBox`, `fly` in `js/main.js`).
- `js/map/labels.js`: `renderLabels`, `setLabelsActive`, `setLabelsOutside`. `js/map/render.js`: `setCapitalMarker` (**one** dot), `updateCapitalMarkers`, `setCountryHighlight`, `countryIdAt`. `js/capitals.js`: `capitalName`, `capitalLonLat`. `js/geo/nearby.js`: `nearestCountries`. `js/regions.js`: `regionOf`, `continentOf`, `regionLabel`, `countriesInRegion`. `js/ui/flag-img.js`.
- Prefs (`geogame.v1.prefs`, `js/store.js`) hold the settings, `map` and `theme` and are exported with them (`js/transfer.js`).

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site; no outside requests at runtime. **No new data files**: the card uses only what's already in `countries.json` and `capitals.json`.
- Explore is **not a mode**: it isn't in `MODE_OPTIONS` or `TOPICS`, and it never touches settings, saves, bests, stats, history or the per-country record. A saved game is left exactly as it was.
- Every mode and feature behaves exactly as before. Existing ids stay; the topic-overlay and touch-layout specs change only for the fourth tile.
- Touch targets ≥ 44 px, 4.5:1 contrast in both themes, phone portrait and landscape layouts (M15, M20).
- One numbered step = one commit, with unit tests and specs shipped alongside. Built-in browser only for a quick look at new visuals.

## Decisions
| Topic | Decision |
|---|---|
| Entry | A **fourth tile, Explore** (its own icon, "Browse the map at your own pace", and no best line) after Capitals on Pick a topic. The tiles go to a single row of four on a wide screen and 2 × 2 on a phone; they must fit 1280 × 720 with the saved-game strip showing. Clicking it closes the overlay and slides up the **explore dock**. There's no Play step. |
| Explore dock | Same look as the setup dock. **Back** (to Pick a topic), the title "Explore", and three rows: **Region** (same menu and counts as the setup dock), **Country names** (On / Off, default On) and **Capital dots** (On / Off, default Off). It holds the country card when one is open. A phone gets a bottom sheet as in M20. |
| Region | Works **as in games**: countries outside the region are greyed out and can't be clicked, their microstate rings are hidden and the camera frames the region. Changing the Region row applies at once: it reframes the map and closes any card whose country is now outside. Pan, zoom and the reset button work as usual. |
| Explore prefs | `explore: { region, names, capitals }` in `geogame.v1.prefs`, written only when it differs from the defaults (World, On, Off), and exported and imported with the other prefs (an unknown or bad value falls back to its default). It's **separate from the game Region**, so exploring never changes your game options. |
| Clicking | Click or tap a clickable country (or its microstate ring, or its capital dot) to select it: Name-style highlight and a **card** in the dock. The camera doesn't move. Clicking another country swaps the card; clicking the sea or **×** closes it; Esc closes the card first, then a second Esc goes Back. Hover colour as in games (not on touch). |
| Card | The flag (true proportions), the name, **Also called** (the country's `altNames`, when there are any), **Capital** (name; its dot shows on the map in the "correct" style while the card is open, whatever the Capital dots row says), **Region** (`Western Africa · Africa`) and **Nearby**: up to 4 nearest countries inside the current region (`nearestCountries`), as buttons that fly to that country and open its card. All built by a pure `exploreCard(country, { capitals, pool })` in `js/explore.js`. |
| Names toggle | On: the M8 labels for the clickable countries (`setLabelsActive`, `setLabelsOutside`), same size and overlap rules as the label modes. The selected country's label always shows. |
| Capital dots | On: a dot for **every** capital in the region (a neutral "plain" style, constant on-screen size via `updateCapitalMarkers`). `render.js` gains `setCapitalMarkers(svg, list)` for many dots; `setCapitalMarker` keeps working for one, so the capital modes are unchanged. Dots never take clicks away from small countries: a dot click selects its country. |
| Jump into a game | The card has **Play {region}** (the country's region from the 17, such as "Play Western Africa"). It sets the remembered game Region to that region, leaves Explore and opens **Pick a topic**, so you then choose the topic and way to play as usual (the setup dock previews the region). A saved game isn't touched; the strip still offers Continue. |
| No game machinery | No timer, pause button, progress bar, countdown, Skip or end panel. The globe popover (projection and centre) and the theme button work as everywhere. A reload while exploring opens Pick a topic, as now. |
| Debug | `__geogame.explore()` returns `{ open, region, selected, names, capitals }`; `__geogame.exploreSelect(id)` selects a country, for specs. `?debug` readout shows "explore". |

## Deliverables
```
js/explore.js                       // NEW, pure: exploreCard, normaliseExplorePrefs, defaults
js/ui/explore-dock.js               // NEW: the dock, its rows and menus, the card
js/map/render.js                    // CHANGED: setCapitalMarkers (many dots, plain style)
js/ui/topic-overlay.js              // CHANGED: the fourth tile
js/store.js, js/transfer.js         // CHANGED: explore prefs, export and import
js/main.js, js/debug.js, index.html, css/ui.css, css/theme.css   // CHANGED: explore state, clicks, greying, labels, tile layout
tests/explore.test.mjs              // NEW; plus render, store, transfer and topic-overlay tests
e2e/explore.spec.mjs, e2e/touch-explore.spec.mjs   // NEW; plus topic-flow, touch-layout and data-export/import additions
docs/gameplay.md, docs/design/first-steps.md, docs/design/milestone-22-notes.md
```

## Steps
1. **Pure parts.** `js/explore.js`: `exploreCard` (flag id, name, also-called, capital, region line, nearby within the pool, nearest first, never itself) and `normaliseExplorePrefs`. Store and transfer: the `explore` pref is read, written only when not default, exported and imported, and a bad value falls back. Unit tests for all of these; old prefs and export files load unchanged.
2. **Many capital dots.** `setCapitalMarkers` in `render.js`, kept at a constant size by `updateCapitalMarkers`; a dot click resolves to its country. Unit tests on the stand-in DOM; existing capital-mode specs pass unchanged.
3. **Tile and dock.** The fourth tile (layouts for desktop, phone and landscape), the explore dock with Back and its three rows, region greying and framing, names and dots toggles, prefs. Specs: the tile opens Explore with no timer or progress bar; Region switch reframes and greys; toggles show and hide labels and dots and are remembered after a reload; Back returns to Pick a topic; four tiles fit 1280 × 720 and the phone layout.
4. **Card.** Click or tap to select, the card, Nearby buttons, the capital dot for the open card, close by sea click, × and Esc. Specs `e2e/explore.spec.mjs` (Europe, `?debug`): clicking France shows its flag, "Paris" and "Western Europe · Europe"; Nearby flies and swaps the card; a greyed country does nothing; Esc closes then goes Back; stats, bests and a saved game are unchanged after exploring.
5. **Play {region}.** The card button sets the game Region and opens Pick a topic; a saved game survives. Spec: from Kenya's card, Play Eastern Africa → Pick a topic → Countries shows Eastern Africa in the setup dock. `e2e/touch-explore.spec.mjs`: tap a country, the card fits the phone sheet, Play works.
6. **Docs.** `gameplay.md` (an Explore section), `first-steps.md` (M22 row, changes, file layout, Explore out of Later), `design/milestone-22-notes.md`.

## Acceptance checklist
- [ ] Explore tile opens the explore dock; four tiles fit 1280 × 720 and the phone layouts (spec)
- [ ] Region works as in games and can be switched inside Explore; it's separate from the game Region (unit + spec)
- [ ] Country names and Capital dots toggles work and are remembered, exported and imported (unit + spec)
- [ ] The card shows flag, name, also-called, capital with its dot, region and Nearby; Nearby flies and swaps (unit + spec)
- [ ] Play {region} sets the game Region and opens Pick a topic; a saved game is untouched (spec)
- [ ] Nothing is recorded in stats, bests, history or saves (spec)
- [ ] All modes behave exactly as before; capital modes still show one dot (existing tests and specs)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass
- [ ] Tile, dock, card and dots look right at 1280 × 720 and on a phone, in both themes (look)

## Known quirks (accepted)
- "Nearby" is by distance between borders, not shared borders, so islands list their nearest neighbours across the sea.
- With every capital dot on in World view, dots crowd in Europe and the Caribbean at low zoom; zoom in to separate them.
- Play {region} uses the country's region (one of the 17), not its continent or the region you're exploring.

## Out of scope (later)
Extra facts on the card (population, area, languages, currency: a new vendored dataset), a search box, a seen-countries tracker, capital-name labels, a globe view for Explore.
