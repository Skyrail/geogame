# Milestone 16: Packaging and hosting

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design. M1–M15 are ✅ Done (387 unit tests, 184 Playwright specs).

**Status: ✅ Done** (as-built notes: `design/milestone-16-notes.md`). As built, `dist/` has no `.nojekyll`: a Pages deploy through Actions doesn't run Jekyll, so it was dropped (see the notes).

## Goal
One command turns the repo into a host-ready static site, and every push to `main` deploys it to GitHub Pages after the tests pass against the built copy.
- `npm run build` → `dist/`: only the files the game needs, with a versioned asset folder so returning players get new code straight after a release.
- `npm run release` → unit tests, build, the full Playwright suite against `dist/` (served under a sub-path, like Pages), then `release/geogame-<version>.zip` for uploading anywhere else (Netlify, Cloudflare Pages, itch.io, any static host).
- `.github/workflows/pages.yml` does the same checks in CI and deploys `dist/` to Pages.

## Starting point
- The site already uses **relative URLs only**: `css/…` and `js/main.js` in `index.html`, `loadJson('data/countries.json')` and `data/capitals.json` in `main.js`, `flags/<iso2>.svg` in `js/flags.js`, relative `import`s throughout, plus one dynamic `import('./debug.js')`. Data and flag URLs resolve against the **document**; imports resolve against the **module**.
- Runtime files: `index.html`, `css/`, `js/`, `data/`, `flags/` (243 files, about 6 MB; flags 3.6 MB, data 2.1 MB).
- `tools/serve.mjs` serves the repo root (fixed) with `Cache-Control: no-cache`. Playwright (`playwright.config.mjs`) starts it on 8080 with `reuseExistingServer: true`; two projects, `chromium` and `touch`. Specs open the game with ``goto(`/?seed=${seed}&debug`)`` (two call sites).
- No git remote yet. Node 22 locally (`zlib.crc32` is available).

## Hard rules
- Vanilla JS/CSS/HTML; tooling uses Node built-ins only. No bundler, minifier or new npm packages. `@playwright/test` stays the one dev-only dependency.
- **The game's behaviour doesn't change.** Source files stay runnable as they are with `node tools/serve.mjs`; the build only copies and rewrites `index.html`.
- One numbered step = one commit, with its tests.

## Decisions
| Topic | Decision |
|---|---|
| Targets | **Both:** a host-agnostic `dist/` (plus a zip) **and** a GitHub Pages workflow that deploys that same `dist/`. |
| Layout of `dist/` | `index.html`, `.nojekyll` and `version.txt` at the top; **everything else in `dist/<version>/`** (`css/`, `js/`, `data/`, `flags/`, with `flags/CREDITS.md`). The build rewrites the three tags in `index.html` to `<version>/css/…` and `<version>/js/main.js`. |
| Cache-busting | Changing the folder name per release busts every file at once, with no rewriting of imports. To make data and flags follow the code into the versioned folder, `main.js` and `flags.js` resolve them **relative to the module** (`new URL('../data/countries.json', import.meta.url)`), which gives the same URLs in the source tree. Only `index.html` stays unversioned; Pages caches it for 10 minutes. |
| Version | `git rev-parse --short HEAD`, plus `-dirty` when the working tree has uncommitted changes; `--version <v>` overrides. Written to `dist/version.txt` and shown in the `?debug` panel. |
| Sub-path | Pages serves a project site at `https://<user>.github.io/geogame/`, so nothing may start with `/`. A unit test fails on any root-absolute URL in `index.html`, `css/` or `js/`. The two spec `goto` calls become `./?seed=…`, so they work under a base path. |
| Excluded | Everything that isn't runtime: `tools/`, `tests/`, `e2e/`, `docs/`, `node_modules/`, `package*.json`, Playwright output, `README.md`, dotfiles, `.DS_Store`. The build copies an explicit allowlist (the five runtime entries), so new dev files never leak in. |
| No minifying | Hosts gzip or brotli for us, and readable sources suit a learning project. |
| Checks | `npm run release` and CI both run `node --test`, then the **full** Playwright suite (both projects) against `dist/` served at `/geogame/` on port 8081, so a missing file or a root-absolute URL fails the release. |
| Serving `dist/` | `tools/serve.mjs` gains `--root <dir>` (default: repo root) and `--base <path>` (default `/`; requests outside the base get 404, and the bare base without a slash redirects to it). The plain `node tools/serve.mjs [port]` usage keeps working. |
| Playwright | `E2E_DIST=1` switches the config to port 8081, `serve.mjs --root dist --base /geogame/`, `baseURL` `http://localhost:8081/geogame/` and `reuseExistingServer: false`, so a dist run never hits the dev server on 8080. Plain `npm run e2e` is unchanged. |
| Zip | `release/geogame-<version>.zip` holds the contents of `dist/` (so it unzips straight into a host's web root). It's written by `tools/zip.mjs`: a small zip writer on `node:zlib` (`deflateRawSync`, `crc32`). Flags are already compact SVGs, so everything is deflated. |
| npm scripts | `build` (`node tools/build-site.mjs`), `e2e:dist` (`E2E_DIST=1 playwright test`), `release` (test → build → e2e:dist → zip). `dist/` and `release/` are git-ignored. |
| CI | `.github/workflows/pages.yml`, on push to `main` and manual dispatch. One build job (checkout, Node 22, `npm ci`, `npx playwright install --with-deps chromium`, `node --test`, `npm run build`, `npm run e2e:dist`, upload `dist/` as the Pages artifact) and one deploy job. Uses **GitHub's own `actions/*` only** (checkout, setup-node, configure-pages, upload-pages-artifact, deploy-pages), pinned to major versions. They're CI infrastructure, not part of the site, so the no-third-party-code rule isn't affected. Permissions `contents: read`, `pages: write`, `id-token: write`; concurrency group `pages`, no cancelling an in-progress deploy. The Playwright HTML report is uploaded as an artifact when the job fails. |
| Saves | `localStorage` is per origin, and every project site under `<user>.github.io` shares one origin. The `geogame.v1.*` keys are already namespaced, so nothing changes; note it in the README. |
| Manual steps (Aled) | Create the GitHub repo, add it as `origin` and push; in the repo's Settings → Pages, set **Source: GitHub Actions**. The README lists these. |

## Deliverables
```
js/main.js, js/flags.js        // CHANGED: data and flag URLs resolved relative to the module
js/debug.js                    // CHANGED: shows the version (from version.txt when present, else "dev")
e2e/helpers.mjs (+ the other goto call site)   // CHANGED: ./?seed=… instead of /?seed=…
tools/serve.mjs                // CHANGED: --root, --base
tools/build-site.mjs           // NEW: dist/ with a versioned folder, index.html rewrite, .nojekyll, version.txt, summary
tools/zip.mjs                  // NEW: minimal zip writer (built-ins only)
playwright.config.mjs          // CHANGED: E2E_DIST switch
package.json                   // CHANGED: build, e2e:dist, release scripts
.gitignore                     // CHANGED: dist/, release/
.github/workflows/pages.yml    // NEW
tests/relative-urls.test.mjs, tests/serve.test.mjs, tests/build-site.test.mjs, tests/zip.test.mjs   // NEW
README.md                      // CHANGED: Building and deploying
```

## Steps
1. **Module-relative assets and a sub-path guard.** Resolve the data and flag URLs with `new URL(…, import.meta.url)`; switch the spec `goto` calls to `./?seed=…`. `tests/relative-urls.test.mjs` fails on root-absolute `src`/`href`/`url()`/`fetch`/import paths in `index.html`, `css/` and `js/`. No behaviour change: the full suite passes as before.
2. **`serve.mjs` options.** `--root` and `--base`, keeping `node tools/serve.mjs [port]`. Unit tests on the pure path resolver: base stripping, bare-base redirect, 404 outside the base, no escaping the root (`..`, encoded `%2e%2e`).
3. **`tools/build-site.mjs`.** Clean `dist/`, work out the version, copy the allowlist into `dist/<version>/`, rewrite the three `index.html` tags (fail if any of them isn't found exactly once), write `.nojekyll` and `version.txt`, and print files, total size and version. `tests/build-site.test.mjs` builds into a temp folder with `--out` and `--version test`, then checks: the layout; the rewritten tags; every file under `js/`, `css/`, `data/` and `flags/` is present; no excluded paths; and a rerun leaves no stale files. Add the `build` script and the `.gitignore` entries. Show the version in the `?debug` panel.
4. **Playwright against `dist/`.** The `E2E_DIST` switch in `playwright.config.mjs` and the `e2e:dist` script. Run the full suite (both projects) against a fresh build; all 184 specs pass.
5. **Zip and `release`.** `tools/zip.mjs` (`zipDir(dir, outFile)`). `tests/zip.test.mjs` zips a temp folder, reads the central directory back, inflates each entry with `inflateRawSync` and compares bytes and CRCs. Add the `release` script, which writes `release/geogame-<version>.zip` and prints its size.
6. **GitHub Pages workflow.** `.github/workflows/pages.yml` as decided. Check it with a dry read (YAML parses, job order, permissions). It can only run for real once the repo has a remote.
7. **Docs.** README "Building and deploying": `npm run build`, `npm run release`, what's in `dist/` and why it's versioned, the GitHub Pages setup steps, uploading the zip elsewhere, and the shared-origin note on saves. Update `first-steps.md`: the M16 row, the constraints (CI uses GitHub's own actions) and the file layout. Write `design/milestone-16-notes.md`.

## Acceptance checklist
- [x] `npm run build` makes `dist/` with only runtime files under `dist/<version>/`, plus `index.html` and `version.txt` (unit; no `.nojekyll`, see the notes)
- [x] No root-absolute URLs anywhere in the site (unit)
- [x] The full Playwright suite passes against `dist/` served at `/geogame/` (e2e:dist)
- [x] The source tree still runs and passes as before with `node tools/serve.mjs` and `npm run e2e`
- [x] `npm run release` stops at the first failing stage and leaves no zip; on success it writes `release/geogame-<version>.zip`, which unzips into a working site (unit + look)
- [x] `?debug` shows the version (`dev` from source)
- [x] The workflow file deploys only after the unit tests and dist specs pass (read-through; real run once the repo is on GitHub)
- [x] README explains building, releasing and the Pages setup

## Known quirks (accepted)
- A player with the game open across a release keeps the old code but may get a 404 for a flag or the debug module that the old page asks for later. A reload fixes it. Old version folders aren't kept.
- Each release re-downloads everything, including the flags, for returning players. Flags are fetched one at a time as questions need them, so this is spread out.
- `-dirty` versions are allowed for local builds; CI always builds a clean checkout.

## Out of scope (later)
Custom domain, service worker and offline play, minifying or bundling, an in-game "new version available" notice, preview deploys for branches.
