# Milestone 9: Automated browser tests (Playwright)

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-8.md` + `design/milestone-8-notes.md` for what existed before (M8 is ✅ Done).

**Status: ✅ Done (built 2026-11-28). As-built details, deviations and the ticked checklist are in `design/milestone-9-notes.md`; this brief is corrected to match.**

## Goal
Replace the hand-driven browser checks at the end of every milestone with **scripted, deterministic UI tests** run with one command:

```
npm run e2e        # = npx playwright test
```

- Tests drive real Chromium against the static site, click and type like a player, and assert on the DOM and the map's `data-*` attributes.
- Same seed + same settings → same game → same result. No Claude in the loop.
- From M10 each milestone's acceptance checklist is mostly **specs**; the built-in browser is only for new visual work and for debugging failures.

The game itself doesn't change, apart from one debug-only read hook.

## Starting point (end of M8)
- No `package.json`. Unit tests: `node --test`, files `tests/*.test.mjs`, helpers in `tests/helpers/`.
- Dev server: `node tools/serve.mjs [port]` (default 8000; we use **8080**).
- `?seed=N` fixes the country order; `?debug` lazy-loads `js/debug.js`.
- `js/map/fly-to.js` jumps straight to the target under `prefers-reduced-motion: reduce`.
- Map state lives in attributes: `data-state` (`correct` / `wrong` / `missed`, plus `hover` under the mouse), `data-target`, `data-outside`, `data-highlight`, on every element sharing a `data-id`.
- Gotchas: `pagehide` re-saves the live game on reload; a saved game hides **Play** (Continue / New game show instead); pause-menu confirm buttons revert after about 3 seconds.

## Hard rules
- **One exception to "no npm packages":** `@playwright/test` as the only `devDependency`, pinned exactly, `package-lock.json` committed. Nothing else from npm without a new decision.
- The **site** stays vanilla JS/CSS/HTML. Nothing under `index.html`, `css/`, `js/`, `data/` or `flags/` imports from `node_modules` (a unit test, `tests/no-runtime-deps.test.mjs`, checks `index.html`, `css/` and `js/`).
- Unit tests stay `node --test` with Node built-ins only and pass without `npm install`.
- Static site, desktop first, Chromium only (Firefox/WebKit at the end-of-project cross-browser pass).
- One numbered step = one commit.

## Decisions
| Topic | Decision |
|---|---|
| Tool | Playwright Test, one `chromium` project: auto-waiting (no sleeps), headless, built-in web server, traces (since M15 also a `touch` project, Pixel 7 profile, for `e2e/touch-*.spec.mjs`; `chromium` skips those) |
| Layout | `e2e/*.spec.mjs`, helpers in `e2e/helpers.mjs`, config `playwright.config.mjs`. The `.spec.mjs` suffix keeps them out of `node --test`'s glob |
| Scripts | `test` (`node --test`), `e2e` (`playwright test`), `e2e:ui` (`playwright test --ui`); `private`, `type: module` |
| Server | `webServer`: `node tools/serve.mjs 8080`, `reuseExistingServer: true` |
| Viewport / motion | 1280 × 720, `reducedMotion: 'reduce'` |
| Isolation | Fresh browser context per test; a save is made by playing (or injected) then reloading |
| Determinism | Every spec loads `/?seed=42&debug`; settings are set by clicking the start card; no `waitForTimeout` |
| Reading the answer | `?debug` sets a frozen, read-only `window.__geogame = { target(), choices(), settings() }` (ids and plain data only; since M14 also `countdown()`, and since M12 `target()` adds the `capital` in the capital modes). Specs never import game modules |
| Selectors | Roles and labels first, then existing ids, then `[data-id]` on the map. No ids or labels were added to the game |
| Map clicks | `clickCountry` finds a point where the browser says the country is on top (its own geometry, no hard-coded pixels) |
| Console | A shared fixture fails any test that logs a page error or `console.error` |
| Failures | `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`, `retries: 0` |
| Snapshots | None (baselines differ between machines) |
| Ignored files | `node_modules/`, `test-results/`, `playwright-report/`, `blob-report/`, `playwright/.cache/` |
| Where it runs | Aled's machine (`npm install`, `npx playwright install chromium`, `npm run e2e`). The device shell can't download Chromium |

## Deliverables
```
package.json, package-lock.json      // private, @playwright/test 1.65.1, scripts
playwright.config.mjs
.gitignore                           // + node_modules, test-results, reports
e2e/helpers.mjs                      // test fixture, openGame/chooseSettings/play/startGame, clickCountry, injectSave, …
e2e/start-card.spec.mjs, find.spec.mjs, name.spec.mjs, flag-name.spec.mjs,
e2e/flag-pick.spec.mjs, save-continue.spec.mjs, end-screen.spec.mjs
js/debug.js                          // window.__geogame (debug only)
tests/no-runtime-deps.test.mjs       // site files never use node_modules, bare imports or external URLs
tests/debug-hook.test.mjs            // the hook exists and returns plain data; main.js loads debug.js only under ?debug
README.md                            // Testing section
```

## Steps
0. **Toolchain check** (no commit): `npm install` works; Chromium's download was blocked in the device shell, so specs run on Aled's machine.
1. **Tooling:** `package.json`, lock file, config, `.gitignore`, deps guard test, a smoke spec.
2. **Debug hook** in `initDebug` + unit test.
3. **Helpers + start card specs:** 2 × 2 tiles; arrow keys; title, intro and Options summary per mode; Difficulty row for **Name the country and Pick the flag** only (with its description) and Flags beside answers for Find and Name only; the card fits 1280 × 720 with Options open; a reload keeps the choices.
4. **Mode specs** (Europe, 10 countries, 3 tries, timer off):
   - **Find:** correct click; wrong click (`km out`, a try used); ocean and greyed-out clicks cost nothing; last-try subregion hint (none with 1 try); Skip → `missed` + Next; Flags beside answers On/Off.
   - **Name:** target has `data-target`, map clicks ignored; Easy keys 1–4 and a disabled wrong button; Medium filter, Up/Down, Enter, tried rows skipped; Hard typo accepted, unknown text and repeats free; first-letter hint on the last try.
   - **Name the flag** (click-the-labelled-map version): question flag has an empty alt and `Flag to identify` label; no `data-target`, view doesn't move; correct → green + `✓ X` with its flag; wrong → `km out` with the clicked country's flag; subregion hint on the last try, none with 1 try.
   - **Pick the flag:** wide panel (≥ 400 px); Easy 4 flags `Flag 1`–`Flag 4`, Hard 8 in a 4 × 2 grid; keys pick; a wrong flag is disabled and its country flashes; same seed → same flag order; and the former M8 `[~]` items: Medium look-alikes (Romania with Chad or Andorra), the Liechtenstein/San Marino ring bold when targeted, Nepal's flag keeping its shape in the Hard grid.
5. **Save/Continue and end screen:** for each mode, one wrong answer, reload, change the card's tile and difficulty, Continue → same mode, level, target, tries and marked choices; an M7-shaped save (no `showFlags`) continues with flags On; a bad `mode` falls back to Find. End game (pause menu, two clicks) → settings line, missed list with flags (flag modes always; Find/Name only when Flags beside answers is On), click an entry → `data-highlight`; includes Name the flag and Play again.
6. **Docs:** README Testing section, `first-steps.md`, `design/milestone-9-notes.md`.

## Known quirks (accepted)
- `npm install` adds a git-ignored `node_modules/` (~10 MB) plus Playwright's own Chromium download (~150 MB). Neither is needed to play or run unit tests.
- Specs check behaviour, not looks; an ugly but in-bounds layout still needs an eye.
- A reload re-saves the live game (`pagehide`), so specs that need a clean start use a fresh context.

## Out of scope (later)
Visual snapshot baselines, Firefox/WebKit projects, CI, accessibility scanning, performance budgets, touch emulation (since done in M15: the `touch` project).
