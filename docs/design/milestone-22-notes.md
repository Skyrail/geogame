# Milestone 22: as-built notes

Companion to `design/milestone-22.md` (the brief; treat this milestone as ✅ Done). Commits: 1 `explore.js` and the prefs, 2 `setCapitalMarkers`, 3 tile and dock, 4–5 card, Nearby and Play {region} (one commit), 6 docs.

## Results
- `node --test`: **564** passing (556 before M22; new: `explore`, plus cases in `microstates` for the dots).
- New specs: `explore` (13 cases), `touch-explore`, and additions to `start-card`, `touch-layout` and `data-import`.

## What changed from the brief
- **Steps 4 and 5 are one commit.** The card, Nearby and Play {region} live in the same dock file and handlers, so the card was built with its Play button.
- **Phone tiles stay one column of four compact rows**, not 2 × 2: the M20 phone tile (icon beside text) doesn't fit two across at 390 px with 44 px targets. Four rows fit the screen with room to spare. Desktop is one row of four (the topic card widened from 880 to 960 px).
- **Also called** is the data's `altNames` plus the accepted short forms in `names.js` (`ALT_NAMES`: `USA`, `America`, …), minus the name itself. The data files carry almost no `altNames` of their own.
- **The selected country's label** always shows through the guess-label layer (`setGuessLabels`), so it is named even with Country names Off.
- **Many dots** go in their own group (`.capital-all`, under the single dot's group), so the single dot of the capital modes and the card's dot never clear them. Dots take no clicks (as before): a click lands on the country under the dot, which is the same country, so a dot click selects it.
- **Debug:** `__geogame.explore()` and `__geogame.exploreSelect(id)` as briefed; the readout's Playing line says `explore · FRA`.
- Exploring re-applies its region, labels and dots after a projection change (`rebuildMap`).

## Follow-up: Explore without the bottom pane
The first version showed the full dock (Back, three rows) whenever Explore was open, which covered the map before anything was clicked. Now the bottom pane (`#explore-dock`) holds only the country card and is hidden until a country is selected. **‹ Topics** is a chip at the top left (`#explore-top`, same place as the play chip) and the three options (Region, Country names, Capital dots) are one small menu (`#explore-menu`) opened by a sliders button among the map buttons (`#explore-btn`, only shown while exploring). Esc closes the menu, then the card, then goes back. The region is framed in the whole map, since nothing covers it.

## Known quirks
- As briefed: "Nearby" is by distance between borders; World-wide dots crowd in Europe at low zoom; Play {region} uses the country's own region.
- The card's dock grows upward and can cover a selected country near the bottom of the map (the camera doesn't move, as briefed), as in M21's any-order game.
