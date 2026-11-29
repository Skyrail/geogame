# Milestone 20: GUI redesign (topic overlay, setup dock, play dock; light and dark)

Build brief for an LLM coding agent. Read `design/first-steps.md` (Game summary, Game modes, File layout), `design/milestone-15.md` (touch and small-screen layouts), `design/milestone-17.md` (map button and popover) and `design/milestone-18.md` (Match the flags, flag hint).

**Status: ✅ Done** (see `design/milestone-20-notes.md` for what changed from this brief).

**Mockups:** the "D" rows of the design canvas *Geography Game – GUI redesign directions* (https://claude.ai/artifact/Azj6AWKo9g5BDd7ryiWZFj): light and dark versions of Pick a topic, Set up (Capitals), Set up (Flags), Playing (Name the capital), Playing (Match the flags) and End of game. Rows A–C are rejected alternatives. The mockup's map shapes are placeholders.

## Goal
The start card has grown into a hodge-podge: 7 mode tiles in a 2 × 4 grid, ten option rows, and projection settings mixed in with game settings. Replace it with a three-step flow, give play and the end screen the same look, and add a dark theme:
1. **Pick a topic:** an overlay with three big tiles: Countries, Flags and Capitals.
2. **Set up:** the overlay closes and a **dock** slides up at the bottom. It holds the topic's ways to play, a short settings list and Play. The chosen region is previewed on the map.
3. **Play:** one **play dock** at the bottom for every mode.
4. **End of game:** a side panel that leaves the coloured map in view.

**Light and dark themes**, switched from a button that's always on screen.

## Starting point
- `index.html`: `#start-overlay .card` (modes in `#start-modes`, `#start-options` `<details>` with `#opt-groups`, buttons `#start-play`, `#start-continue`, `#start-new`, `#start-practice`, `#start-stats`), `#game-panel` (top-left, `gp-*` ids), `#end-panel` (`ep-*`), `#stats-overlay`, `#pause-overlay`, `#map-popover`, `.zoom-controls` (pause, map, zoom in/out/reset).
- `js/ui/game-panel.js` (677 lines) builds the start card (tiles, option rows, `regionChoices`) and runs the in-game panel. Also `end-panel.js`, `stats-panel.js`, `pause-menu.js`, `map-menu.js`, `flag-tray.js`, `confirm.js`.
- `js/settings.js`: `MODE_OPTIONS` (7 modes), `LEVEL_MODES`, `FLAG_MODES`, `CAPITAL_MODES`, `LABEL_MODES`, `hasCountdown`, keys `{ mode, level, maxTries, timer, count, region, showFlags, showNames, countdown, flagHint }`.
- `css/theme.css`: every colour is a variable on `:root`. `?theme=name` sets `data-theme` on `<html>` (`js/main.js`). `css/main.css` (559 lines) has the M15 media queries for phone portrait, landscape (`max-height: 500px`) and `pointer: coarse`.
- Prefs (`geogame.v1.prefs` in `js/store.js`) hold the settings plus `map` (projection and centre), and are exported with them.
- `main.js` has a `homeBox` (the region's camera frame) and `fly(target)`.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site. **No outside requests at runtime:** the two Google fonts are downloaded once and served from the repo (see Decisions).
- **No new save version and no settings changes.** Settings keys, modes, best keys, the settings line, saves, history and exports are unchanged. The only new stored value is the theme pref.
- Every mode, option and feature that works today still works: Continue / New game, practise weakest, review, stats, export / import, pause, map popover, countdown, flag hint, guess labels, touch input, `?debug`, `?theme=`.
- Keep the existing element ids wherever an element survives (specs and `e2e/helpers.mjs` use them). When an id has to go, update the helpers in the same commit.
- Touch targets stay ≥ 44 px (`touch-targets.spec.mjs`). Text meets 4.5:1 contrast in both themes.
- One numbered step = one commit, with unit tests and specs shipped alongside. Use the built-in browser only for a quick look at new visuals.

## Decisions
| Topic | Decision |
|---|---|
| Topics | Three topics map onto the existing modes. **Countries:** Find it (`find`), Name it (`name`). **Flags:** Find it (`flag-name`), Pick it (`flag-pick`), Match them (`flag-match`). **Capitals:** Find it (`capital-find`), Name it (`capital-name`). Kept as a small table in `settings.js` (`TOPICS`, `topicOf(mode)`), with tests showing each mode is in exactly one topic. The labels in the setup dock are short ("Find it on the map", "Name it", "Pick it", "Match them") with a one-line description. `MODE_LABELS` keeps the full names for the settings line, stats and the in-game label. |
| Pick a topic (overlay) | Replaces the start card's contents. Heading "What shall we practise?" and a Stats button. Three tiles, each a real `<button>` with an icon, the topic name, a one-line description and "N ways to play · Best X / Y" (the best across the topic's modes for the remembered options, or "Not played yet"). When there's a saved game, a strip below the tiles reads "Saved game: Flags · Match them · Europe — 4 of 10", with **Continue** and **New game** (the existing ids). The map stays visible behind a scrim. |
| Setup dock | Clicking a topic closes the overlay and opens the dock at the bottom, with "‹ Topics" and the topic name at the top left. The dock has three parts. **How to play:** the topic's modes as large radio-style buttons, plus the best line (`#start-best`). **Settings:** a short list of rows showing the current values ("Region Europe ›"); see below. **Actions:** Play (`#start-play`) and Practise weakest N (`#start-practice`). The topic and mode come from prefs, so the dock opens on the last-used mode for that topic. Esc or ‹ Topics goes back to the overlay. |
| Settings rows | Each row opens a small menu just above the dock (a `<dialog>` or a positioned popover, one open at a time, closed by Esc or a click outside). Rows are shown only when they apply to the mode, using today's rules. **Region**: the existing region choices. **Countries**: count. **Tries.** **Level** (`LEVEL_MODES` only). **Clock** puts `timer` (Stopwatch on/off) and `countdown` (time per question, hidden for `flag-match`) in one menu; the row reads "Off", "Stopwatch", "20 s each" or "Stopwatch · 20 s each". **Help** holds Flags beside answers, Country names on map (`LABEL_MODES`) and Flag hint (Find the country only); the row lists what's on, or "Off". Same keys and the same normalising as today. |
| Region preview | While the setup dock is open, the chosen region shows on the map: countries outside it use the existing outside state (grey, not clickable), the region's countries use a highlighted fill (`--land-in`) with a stronger border, and the camera flies to the region's frame (the same `homeBox` used at game start). A label on the map reads "Europe · 49 countries". Changing Region updates the preview straight away. World shows the whole map with no grey. Clicking the map in setup does nothing. |
| Map settings | Projection and Centre leave the game settings and live **only** in the globe button's popover (it already has both since M17). |
| Play dock | `#game-panel` becomes a dock centred at the bottom (about 760 px wide; 860 px for Match the flags). From the top: a **progress bar** with "5 of 10" and the clock; the **prompt** ("What's the capital of" / **Portugal**) with tries as small squares; the mode's **answer area** (Easy choices, Medium filter list, Hard text box with Guess, flag choices, the Match tray); and a **message line** with Skip / Next. The countdown is a thin bar under the progress bar, turning `--bad` in the last 5 s as today. The status counts stay available to screen readers. Pause is a button at the top left, beside a small label such as "Capitals · Name it · Europe". |
| Progress bar | When the round has ≤ 50 questions, one segment per question coloured by result (correct `--ok`, missed `--bad`, current `--accent`, to come `--line`). When it has more than 50, a single bar split into correct / missed / remaining. Pure helper `progressSegments(round)` with unit tests. |
| Match the flags | The tray moves into the play dock. Each flag in the tray shows its tries left as small squares under it, and the selected flag gets an accent border. A placed flag leaves a small flag pin on its country (on top of the green). The country under a dragged flag gets a dashed accent outline. "Give up" replaces Skip in this mode's dock and does what Skip does today. The M18 drag, tap and keyboard rules are unchanged. |
| End of game | `#end-panel` becomes a full-height panel on the right (about 420 px). It has "All done!" with the New best badge, the settings line, a big score ("8 / 10" with "found" or "placed correctly"), three stat boxes (First try · Missed · Time, or the mode's equivalents), then the existing lists as **chips** with flags where the mode uses them ("Missed — tap to see on the map", "Took a few tries"). A chip highlights and labels its country on the map as list items do today. At the bottom: Play again (`#ep-again`, accent, back to the setup dock with the same options), Practise these N, Topics, and the existing review button. |
| Other dialogs | The stats, pause, confirm and map popover dialogs take the new card style (radius, spacing, buttons, theme colours) without changing their layout or behaviour. |
| Map controls | Top right, stacked: theme toggle, map options (globe), then a gap, then zoom in, zoom out and reset. All 44 × 44 with rounded corners, in panel colours. Pause sits at the top left during play only. |
| Theme | New pref `theme`: `'auto'` (default), `'light'` or `'dark'`, stored in the prefs record. It's written only when not `'auto'`, so a record without it reads exactly as before, and it's exported and imported with the other prefs. `'auto'` follows `prefers-color-scheme`. The toggle cycles light ⇄ dark (an explicit choice; the stats panel's data section gets a "Match device" link to go back to auto). The theme applies as `data-theme="light"` or `"dark"` on `<html>` before first paint, from a tiny inline script in `index.html` that reads prefs. `?theme=` still wins for the session. |
| Colour tokens | `css/theme.css` gets two full blocks, `[data-theme="light"]` (also `:root`) and `[data-theme="dark"]`, using the existing variable names where they fit, plus these new ones: `--panel`, `--panel-2`, `--line`, `--text`, `--muted`, `--accent` (amber `#f0a92e` light, `#f5b544` dark), `--accent-soft`, `--accent-ink` (`#1a1300`, text on accent), `--accent-strong` (accent as text or border: `#a05f00` light, `#f5b544` dark), `--ok`, `--bad`, `--bad-text`, `--land-in`, `--land-out`, `--edge-in`, `--scrim`, `--shadow`. Start from the values in the mockup. The map colours (ocean, land, borders, correct / wrong / missed, target, highlight, capital dots) get dark values too. A unit test parses `theme.css` and checks that both blocks define the same variables and that the text pairs pass 4.5:1. |
| Type | As in the mockup: **Space Grotesk** (500, 700) for headings, prompts, big numbers and the Play / Guess buttons, and **Inter** (400, 500, 600) for everything else. Both are OFL-licensed Google Fonts and are **vendored**: `tools/fetch-fonts.mjs` downloads the latin-subset variable `woff2` files once from the Google Fonts CSS2 API (the URLs it used are recorded in `fonts/CREDITS.md`), and they're committed under `fonts/` with `fonts/OFL.txt`. `@font-face` rules in `css/fonts.css` use `font-display: swap`, and `index.html` preloads both files. The fallbacks are `system-ui, sans-serif`. **Budget: `fonts/` ≤ 150 KB**, checked by a unit test. `npm run build` copies `fonts/` into the versioned asset folder; `e2e:dist` checks that they load and that no request leaves the site. |
| Phones and tablets (M15) | **Portrait phone:** the topic tiles stack into full-width rows; the setup dock is a bottom sheet with How to play on top, Settings as a two-column grid of rows below, and Play full width at the bottom; the play dock is full width with the tray scrolling sideways (6 flags as today); the end panel is a bottom sheet that can be dragged up to full height. **Landscape phone (`max-height: 500px`):** the setup and play docks go into a left-hand column so the map keeps its height. Tablets use the desktop layout. |
| Motion | The dock slides up and the overlay fades (about 200 ms). Both are off under `prefers-reduced-motion`. |

## Deliverables
```
index.html                       // CHANGED: topic overlay, setup dock, play dock, end panel, controls, inline theme script
css/theme.css                    // REWRITTEN: light and dark tokens
css/fonts.css                    // NEW: @font-face for Space Grotesk and Inter
fonts/*.woff2, fonts/OFL.txt, fonts/CREDITS.md   // NEW: vendored fonts
tools/fetch-fonts.mjs            // NEW: one-off download, like fetch-flags.mjs
css/main.css                     // REWRITTEN in places: docks, panels, menus, M15 layouts (split into css/ui.css if it passes ~800 lines)
js/settings.js                   // CHANGED: TOPICS, topicOf, short mode labels
js/store.js                      // CHANGED: theme pref (load, save, export, import)
js/theme.js                      // NEW: resolve and apply theme, the toggle
js/ui/topic-overlay.js           // NEW: Pick a topic, saved-game strip
js/ui/setup-dock.js              // NEW: How to play, settings rows and menus, region preview hook
js/ui/game-panel.js              // CHANGED: start card code moves out; becomes the play dock; progressSegments
js/ui/end-panel.js, flag-tray.js, stats-panel.js, pause-menu.js, map-menu.js   // CHANGED
js/main.js                       // CHANGED: overlay → dock → play flow, region preview, theme
tests/topics.test.mjs, tests/theme.test.mjs, tests/progress.test.mjs, tests/fonts.test.mjs   // NEW; plus settings, store, game-panel tests
e2e/topic-flow.spec.mjs, e2e/theme.spec.mjs, e2e/region-preview.spec.mjs   // NEW; start-card, touch-layout, touch-targets and others updated
e2e/helpers.mjs                  // CHANGED: start a game through topic → mode → Play
README.md
```

## Steps
1. **Theme tokens, fonts and switch.** Rewrite `theme.css` with light and dark blocks and move every colour in `main.css` onto the tokens; add `js/theme.js`, the theme pref and the inline pre-paint script; put the toggle with the map controls and restyle those controls. The layout is otherwise unchanged. Unit tests: token parity and contrast, theme pref normalising, export / import round trip. Spec (`theme.spec.mjs`): auto follows an emulated `prefers-color-scheme`, the toggle persists across a reload, `?theme=` wins.
   Also vendor the fonts: `tools/fetch-fonts.mjs`, `fonts/` (woff2, `OFL.txt`, `CREDITS.md`), `css/fonts.css`, preload links, and the build copying them. Unit tests: the font files exist, `fonts/` is under budget, every `@font-face` `src` points at a committed file. Spec: both families are loaded (`document.fonts.check`) and no request goes to another host.
2. **Topics in settings.** `TOPICS`, `topicOf` and the short labels, with unit tests. No UI change yet.
3. **Pick a topic overlay.** New overlay with the tiles and the saved-game strip (Continue / New game). Clicking a tile opens the old options UI for now (temporary), so every spec keeps passing. Update `e2e/helpers.mjs` to start games through a topic. Specs: tiles show each topic's best; Continue and New game work from the strip.
4. **Setup dock.** The dock with How to play, settings rows and their menus, Play and Practise, ‹ Topics and Esc. The old option rows and Projection / Centre come off the start card. Unit tests: which rows show for each mode; the Clock and Help row summaries. Specs (`topic-flow.spec.mjs`): the last-used mode per topic is remembered; every option still changes the game and its settings line; hidden rows match today's rules (no countdown in Match, Level only in level modes, Flag hint only in Find). `start-card.spec.mjs` is rewritten for the new flow.
5. **Region preview.** Outside / inside states and the label while setting up, the camera flying to the region, World showing everything, no map clicks during setup. Spec (`region-preview.spec.mjs`): picking Europe greys a non-European country and flies the camera; switching to World clears it.
6. **Play dock.** Move the in-game panel into the dock with the progress bar, prompt, answer areas, message line and the top-left pause and label. `progressSegments` with unit tests (≤ 50 segments and the summary bar). The existing mode specs pass, with only selector updates.
7. **Match the flags in the dock.** Tray in the dock with tries per flag, flag pins on placed countries, dashed drop target, Give up. `flag-match.spec.mjs` and `touch-flag-match.spec.mjs` pass, plus new checks for pins and the tries squares.
8. **End panel.** Right-hand panel, score, stat boxes, chips with flags, chip highlight, Play again back to the setup dock with the same options, Practise these, Topics, review. `end-screen.spec.mjs`, `review.spec.mjs` and `practice.spec.mjs` updated and passing.
9. **Dialogs and touch layouts.** Restyle the stats, pause, confirm and map popover dialogs; add the portrait phone, landscape and tablet layouts for the overlay, both docks and the end panel. `touch-layout`, `touch-targets`, `touch-map-menu` and `touch-gestures` specs updated and passing in both themes. A quick look in the built-in browser at 1280 × 800, a phone in portrait and a phone in landscape, light and dark.
10. **Docs.** README (screenshots if there are any), `first-steps.md` (M20 row, Game summary, File layout, theme in the prefs section), `design/milestone-20-notes.md` (layout measurements, anything that changed from this brief, tests whose selectors moved).

## Acceptance checklist
- [ ] Pick a topic → setup dock → play → end panel works for all 7 modes (spec)
- [ ] Every setting still applies and shows only when today's rules allow (unit + spec)
- [ ] Region preview greys outside countries and flies to the region (spec)
- [ ] Projection and centre are only in the map popover, and still work (spec)
- [ ] Space Grotesk and Inter load from the site itself, under 150 KB, with no outside requests (unit + spec)
- [ ] Light and dark themes, auto by default, toggle persists, `?theme=` still works (spec)
- [ ] Both themes define the same tokens and pass contrast (unit)
- [ ] Saves, bests, history and exports from before still load and Continue (spec)
- [ ] Touch layouts and 44 px targets pass in both themes (spec)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass

## Known quirks (accepted)
- The fonts add up to about 150 KB to the first load. With `swap`, text can show briefly in the fallback font before they arrive.
- Rounds over 50 questions show a summary bar rather than one segment per question.

## Out of scope (later)
More themes than light and dark, custom accent colours, animated transitions between topics, a redesign of the stats panel's layout, sounds.
