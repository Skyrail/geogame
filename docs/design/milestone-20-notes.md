# Milestone 20: as-built notes

Companion to `design/milestone-20.md` (the brief; treat this milestone as ✅ Done). Commits: 1 theme tokens, fonts and the switch, 2 topics in settings, 3–5 topic overlay, setup dock and region preview (one commit), 6 play dock, 7 Match the flags in the dock, 8 end panel, 9 dialogs and layouts, 10 docs.

## Results
- `node --test`: **523** passing (496 before M20; new: `theme`, `fonts`, `topics`, `setup-rows`, `progress`, plus layout and viewport cases).
- `npm run e2e` and `npm run e2e:dist`: **334** passing (220 before). New specs: `theme`, `start-card` (rewritten as the topic overlay), `topic-flow`, `region-preview`, `play-dock`, plus additions to `flag-match`, `end-screen`, `touch-targets` (both themes) and `touch-layout` (both themes, the end sheet's handle).
- `fonts/` is **70.7 KB** (Space Grotesk 22.3, Inter 48.4) against the 150 KB budget; `npm run build` copies it and `e2e:dist` checks that no request leaves the site.
- One known failure unrelated to M20: `e2e/map-detail.spec.mjs` (the pan figure) measured about 1.1 loops of work against a 1.08 budget on the dev machine, and failed the same way on the M19 commit (`2e239f7`), so it is the machine, not the redesign; the `e2e:dist` run passed it.

## What changed from the brief
- **Steps 3, 4 and 5 are one commit.** The temporary "tile opens the old options UI" of step 3 would have been thrown away a step later, so the overlay goes straight to the dock.
- **The setup dock's Play and Practise sit beside the title on a desktop** (absolute, top right of the dock) to keep the dock about 330 px tall; they are stacked at the bottom on a phone, as the brief says. Taller docks left too little map above them.
- **Camera cover.** Every camera move (home view, a Name target, the preview, the end view) is framed in what the docks leave free: `dockCover` in `js/layout.js` gives the dock's height at the bottom (a column on the left on a short screen), plus 76 px on the right for the map buttons and 64 px at the top for the pause chip or region label, so a country is never framed under them. `vp.fitClear` takes `left` and `top` insets for this. The old side panel for Name / Pick / Match is gone.
- **The saved-game strip** reads `Saved game: Flags · Match them · Europe — 4 of 10` (`, review` / `, practice` after the region). "Find it on the map" is shortened to "Find it" there.
- **Play again** goes to the dock for the topic of the remembered options. **Practise these N** on the end panel is the same "weakest N" game as the dock's Practise (it counts after the ended game was recorded), not a game of just the countries missed.
- **Last-used mode per topic** is kept for the session only (a Map in `main.js`), seeded from the stored mode: the brief allows no new stored value besides the theme. After a reload the topic of the stored mode opens on it; the others open on their first way to play.
- **Pins** (`setFlagPins` in `render.js`) are drawn at the drop point, or at the middle of the country's box after a Continue (the save doesn't hold where flags landed). They are re-drawn after a projection change.
- **Tray**: eight flags in one row on a desktop (not two rows of four), so the dock keeps its height; on a phone it scrolls sideways.
- **End panel**: the lists keep their `section > h3 + ul > li > button` shape and their `Missed (2)` headings (specs and unit tests read them); the chips are CSS. The old Found row is kept for screen readers (`.sr`), the big score is `aria-hidden`. Without a timer the third box is the score in percent.
- **Bottom sheet**: the end panel's handle drags between 58% and 92% of the screen height (`--ep-h`), or toggles on a tap or Enter.
- **Stats panel "Match device"** is a link in the Your data section, as the brief says; the theme is also in the exported prefs.
- **`?debug` panel** moved down to 72 px from the top so it clears the pause chip.

## Layout measurements (1280 × 720 unless noted)
- Topic card 880 px wide, tiles about 250 × 190. Setup dock 760 px wide, about 330 px tall (Flags, with three ways to play); setup menus 340 px wide, above the dock.
- Play dock 760 px (860 for Match the flags): about 170 px tall for Find, about 390 px for Name (Medium) with its list; Match about 250 px.
- End panel 420 px (340 px on a short screen), full height. Phone portrait: the end panel is a sheet at 58% of the height; docks are full width with at most 72% of the height.
- Phone landscape (max-height 500 px): the docks are a 340 px column on the left, starting 60 px down (under the pause chip).
- Colour contrast: `tests/theme.test.mjs` checks 11 text pairs in both themes at 4.5:1 (the lightest `--accent-soft` had to move from `#fcefd0` to `#fff6e0` for `--accent-strong` text on it).

## Tests whose selectors moved
- `e2e/helpers.mjs`: `chooseSettings` opens the topic and the setting rows' menus (`openSetup`, `openRow`, `showOption`), `play` presses the dock's Play, `backToTopics` goes back for Continue / Stats. `findPoint` now prefers points a few pixels inside a country (the dock and controls cover corners, and a coastal edge point can hit the stroke but miss the game's own hit test).
- `#start-saved` assertions use the new strip text; `#opt-summary` is gone (the dock's rows show the values); `#start-modes label.tile` is `#setup-modes label.mode-opt`; Skip is "Give up" in Match the flags.
- `touch-flag-match` picks a country the pause chip doesn't cover, and checks the tray scrolls sideways instead of fitting six flags in the width.

## Known gaps
- Pan and zoom frames on the 1:10m map are not faster or slower than before the redesign (the pan figure above is the machine).
- Fonts show in the fallback face briefly on a very slow first load (`font-display: swap`).
- No screenshots in the README (the checked looks were 1280 × 800 and 1280 × 720, a phone in portrait and a phone in landscape, light and dark, by Playwright screenshots).
- **A region near the bottom of the world (Oceania, with New Zealand) can still end up partly under the play dock.** The camera can't pan past the world's edge, so a tight frame can't be lifted clear of the dock. `centre.spec.mjs` pans up before clicking New Zealand; players can pan too.
