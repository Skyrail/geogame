# Milestone 8: as-built notes

Companion to `design/milestone-8.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M8 changes" in `design/first-steps.md`. **Name the flag was reworked after the first build; see "Follow-ups" at the end, which supersedes anything below about typing, levels or the camera in that mode.**

## Commits (one brief step each)
| Step | Commit |
|---|---|
| 1 flag assets: `tools/fetch-flags.mjs`, 198 SVGs, `CREDITS.md`, `check-flags.mjs`, asset tests | `2da659e` |
| 2 `js/flags.js`: `flagUrl`, `SIMILAR_GROUPS` (built into `SIMILAR_FLAGS` by `buildSimilarTable`), `similarFlags` | `79c89ff` |
| 3 `js/modes/flag-pick.js` | `9748daa` |
| 4 settings: four modes, `showFlags`, per-mode level text | `04c7321` |
| 5 UI: 2×2 mode tiles, Flags row, flag question, wide flag grid, `formatAnswer`, missed-list flags | `b06dfa5` |
| 6 wiring in `main.js` (+ debug choices label) | `06d47aa` |
| 7 README | `1208792`, `761eedf` |
| Follow-up: flash restores the previous colour | `725a74e` |
| Follow-up: Name the flag on the labelled map | `e8af9f4`, then a README commit |

`node --test`: 237 passing after step 7, 244 after the follow-ups.

## Deviations from the brief
- **Flag size cap is 300 KB, not 150 KB.** Five files are bigger than the starter cap (sv 236 KB, bo 229 KB, af 186 KB, ec 173 KB, mx 156 KB). They are real coats of arms in the source, so the cap in `tools/check-flags.mjs` (`MAX_FILE_BYTES`) was raised rather than the flags altered. The 198 files total about 2.5 MB.
- **Licences.** Wikimedia Commons was blocked in the build environment (403 from the egress allowlist), so licences were not checked file by file at the source. `CREDITS.md` records the source repo and pinned commit (`c09927e…`), the repo's public-domain basis, and a spot-check table for tw, ps, eh, va and xk. **Kosovo's flag carries a caveat** (see `CREDITS.md`) and should be rechecked on Commons when it is reachable.
- **`FLAG_FILE_OVERRIDES` is empty.** Every country's `iso2` matched a file in the source.
- **Pick the flag levels as built:** Easy = answer + 3 of its 6 nearest (4 flags, keys 1–4); Medium = answer + up to 3 lookalikes, topped up randomly (4 flags); Hard = answer + up to 4 lookalikes, topped up (8 flags, 4×2 grid, keys 1–8).
- **Option label column widened** (legend and labels 156 px, descriptions indented to match) because "Flags beside answers" wrapped to three lines.
- **The flag tiles were selectable between commits `04c7321` and `06d47aa`** (settings knew the modes before `main.js` did), so those two commits aren't playable states for the flag modes.

## Step 0 results
Brief's pre-checks passed with no fixes.

## Acceptance checklist
Checked in the built-in browser on `localhost:8080` (`?seed=42&debug`, Chrome-based only) unless it says "unit tests".
- [x] Four mode tiles in a 2×2 grid; Difficulty row for Name the country and Pick the flag only; Flags beside answers row only for Find and Name.
- [x] **Pick the flag, Easy:** wide (440 px) panel, target framed left of it, 4 numbered flags; key 1 (wrong) dims and crosses out Ukraine and says `That's Ukraine, 420 km away` with its flag; key 2 (correct) advances. Same seed → same flags.
- [x] **Pick the flag, Hard:** 8 flags in a 4×2 grid, fits at 1280×720.
- [x] Mid-game reload in Pick the flag: Continue brought back the same target and the same four flags.
- [x] **Find with Flags beside answers On:** the revealed country's flag appears beside "Here is Georgia" and nowhere before the answer. **Off:** no flag.
- [x] End screen: the Missed list has a small flag before each name (Pick the flag, 49 countries); the settings line reads `Pick the flag (hard) · Europe: all 49 countries · 3 tries · timer on`.
- [x] Skip and Next move on without a blank flash (flags are preloaded).
- [x] No console errors in any run.
- [~] Not driven in the browser: Pick the flag Medium; the microstate ring for Liechtenstein / San Marino in a Pick the flag round; an odd-shaped flag (Nepal) in the Hard grid. These sit on the same code paths as the checks above and unit tests, but weren't looked at. (All three are covered by `e2e/flag-pick.spec.mjs` since M9.)

## Follow-ups (after the first build)
**Bug: a wrong guess on an already-found country lost its green.** In Name the country and Pick the flag, picking the flag or name of a country that was already green flashed it red and then cleared it to uncoloured. `flash()` in `main.js` now remembers the colour from before the first flash (green, red or none) and puts it back; flashing again while a flash is running keeps the original colour (and, since `91962e7` after M10, a `hover` colour counts as none). Checked in the browser by turning a distractor green, picking its flag and reading its state at 0.2 s (`wrong`) and 1.5 s (`correct`). No unit test: `flash` lives in `main.js`.

**Change: Name the flag is played on the map.** It no longer has typing, lists or levels.
- The panel shows the flag ("Whose flag?"); the map carries a **country-name overlay**; the player clicks the country, exactly as in Find. The game is `createFindCountry` (tries, km-out message with the clicked country's flag, subregion hint, Skip, reveal, Next). Map clicks, the camera (reveal flies to the country, Next flies home) and the Skip button follow Find (`isClickGame()` in `main.js`).
- **Labels** are a new module, `js/map/labels.js` (pure `layoutLabels` + DOM helpers), with `labelAnchors` in `render.js` (centroid of each country's largest ring, ranked by that ring's size). One `<text>` per country in each of the three world copies, constant 11 px on screen, `pointer-events: none` (clicks fall through to the country). The layout is greedy, biggest country first, skipping any label whose box would overlap one already placed; it re-runs on every view change, so zooming in reveals more. Labels of countries outside the region are hidden and take no space. They're on only while a Name the flag game is live (off on the start card and the end screen). (After M10 a **Country names on map** option, `showNames`, turns them off, and Pick the flag shows them too; since M12 the capital modes do as well: `LABEL_MODES` in `settings.js`.)
- **Settings:** `LEVEL_MODES` is now `['name', 'flag-pick']`; the Difficulty row is hidden for Name the flag and its summary line has no level (`Name the flag · All 198 countries · 3 tries · timer on`). Intro `Click the country that has each flag.`, tile blurb `Find the country with this flag, on the labelled map` (shortened in M12 to `Click the country with this flag`).
- **Old saves:** a Name the flag save from before this change has the Name-the-country shape, which Find's restore rejects, so the start card quietly offers a new game instead of Continue.
- Checked in the browser: world view shows about 93 labels (big and mid-size countries), the flag and "Whose flag?" panel, a click on Brazil gives `9,314 km out` with Brazil's flag; 244 tests pass, no console errors. Not driven: reveal/Next, Continue and the end screen for this mode, a regional game's label hiding, and zoomed-in label density (the layout is unit tested). (Continue and the end screen are covered by M9's specs.)
- Known limits: very long names (e.g. Democratic Republic of the Congo) take a lot of room at world zoom and may hide neighbours' labels until you zoom in; a label sits on its country's centroid, which for a concave country can fall outside it (fixed in `d49659d`: when the centroid is outside, `labelAnchors` uses a point inside the ring instead).

## Testing notes
- **A saved game hides the Play button.** The start card shows Continue / New game when a save exists, and the `pagehide` handler re-saves the live game on every reload, so a scripted click on `#start-play` does nothing. Pick `start-play` or `start-new`, whichever is visible. (This looked like a Pick the flag start bug for a while; it wasn't.)
- `device_bash` runs in a VM that can't reach `localhost:8080`; only the built-in browser can.
- Behind the proxy, Node's `fetch` needs `NODE_USE_ENV_PROXY=1` (noted in `tools/fetch-flags.mjs` and the README).
- The built-in browser's screenshots lag a beat and use a scaled coordinate frame; read state with `javascript_tool` where it matters.
