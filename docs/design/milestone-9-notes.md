# Milestone 9: as-built notes

Companion to `design/milestone-9.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M9 changes" in `design/first-steps.md`.

## Commits
Committed as `992d0a0` (browser tests), followed by the `adfcbe7` refactor (shared round logic, trimmed duplicates). The brief's split was: (1) tooling + deps guard + smoke spec, (2) `window.__geogame` + unit test, (3) helpers + start card specs, (4) mode specs, (5) save/Continue + end screen specs, (6) docs.

## Step 0: toolchain
- Playwright **1.65.1** (pinned exactly in `package.json`); `npm install` works in the device shell.
- **Chromium's download is blocked** there (egress allowlist), so specs can't run in the device shell. They were first run in the cloud container against its system Google Chrome (`playwright.local.config.mjs`, container-only, not in the repo), then on Aled's machine with Playwright's own Chromium (2026-11-28, after the refactor): all pass.

## Results
- `node --test`: **251** passing at M9 (244 + 4 deps-guard + 3 hook tests), with `node_modules` moved away. The `adfcbe7` refactor then moved shared cases into `round.test.mjs` and dropped duplicates.
- `npm run e2e`: **48 specs**, all pass, twice in a row, about 1 minute with one worker. No `waitForTimeout` in `e2e/`. (By the end of M15 and the refactor after it: 387 unit tests and 184 Playwright specs.)
- Break-on-purpose: removing the `data-state="correct"` call from Find's click handler failed "a correct click turns the country green" with `Expected "correct", Received "hover"` and wrote a trace.

## Deviations from the brief
- **Difficulty row** shows for Name the country and Pick the flag only (not Name the flag; it has no levels since the M8 follow-up). Specs check that.
- **Name the flag specs follow the click-the-map version** built after the brief: a wrong click says `N km out` with the clicked country's flag, and the last-try hint is the subregion (not `Starts with`). No-`data-target` and no-camera-move checks are kept.
- **`window.__geogame`:** `target()` → `{ id, name }` or `null`, `choices()` → `[{ id, name }]` or `null`, `settings()` → the settings line string (what the debug panel shows), not an object. Frozen, `?debug` only. (Since M12 `target()` adds `capital` in the capital modes; since M14 there is also `countdown()`, the ms left for the current country or `null`.)
- **`clickCountry`** finds a point where `document.elementFromPoint` says the country is on top, searching the box on a fine grid (a country's box can include far-off territories, e.g. France). `clickOcean` finds open sea the same way. Greyed-out countries have `pointer-events: none`, so that spec uses `clickCountryBox`, which lands on the map beneath.
- **Forcing a target:** the Medium look-alike, Liechtenstein/San Marino ring and Nepal specs inject a save (`injectSave`) with the wanted country first, then Continue.
- **Nepal check** is `object-fit: contain` in a 3:2 box plus the image being taller than wide, not a pixel snapshot.
- **Console guard** ignores `favicon` requests. Reporter is `list` plus an HTML report.
- Extras: a "Play again" spec and a same-seed-twice flag-order spec.
- **No ids or labels were added** to the game; every selector uses an existing role, label or id.

## Acceptance checklist
- [x] `node --test` passes with no `node_modules` (deps guard included).
- [x] Clean-clone `npm install && npx playwright install chromium && npm run e2e`: run on Aled's machine 2026-11-28, all pass.
- [x] Two runs, same result; no `waitForTimeout`.
- [x] Every spec file from Deliverables exists; the four M8 `[~]` items (Medium, ring, Nepal, plus the Name the flag end screen) are covered.
- [x] Breaking something on purpose fails a spec with a readable message and a trace.
- [x] `window.__geogame` exists under `?debug` (every spec relies on it); a unit test checks `main.js` loads `debug.js` only under `?debug`.
- [x] Nothing under `js/`, `css/` or `index.html` references `node_modules` or an external URL (unit test).
- [x] README, `first-steps.md` and these notes updated.

## Testing notes
- A saved game hides **Play**; `play()` clicks whichever of Play / New game is visible.
- The `pagehide` save means a reload in a spec offers Continue / New game, so specs use a fresh context per test and reload instead of clearing storage.
- Hover sets `data-state="hover"` on the country under the mouse, so "not answered" checks must test for `correct|wrong|missed`, not for no attribute.
- Found during M10 planning: on Continue, Name and Pick the flag rebuild Easy choices from all 198 countries instead of the region's pool. Fixed as M10 step 1 (`6d7b2b0`: `restore` gets the region's pool through `restorePool`).
