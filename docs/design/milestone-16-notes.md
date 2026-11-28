# Milestone 16: as-built notes

Companion to `design/milestone-16.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M16 changes" in `design/first-steps.md`.

## Commits
0. `5e0e94b` The brief. 1. `7084d8b` Module-relative data and flag URLs, `./?seed=…` in the specs, `tests/relative-urls.test.mjs`. 2. `0df5007` `serve.mjs --root --base`. 3. `9aab0e6` `tools/build-site.mjs`, `npm run build`, the version in `?debug`. 4. `dae0604` `E2E_DIST`, `npm run e2e:dist`. 5. `e295dee` `tools/zip.mjs`, `npm run release`. 6. `7a065a9` `.github/workflows/pages.yml`. 7. Docs.

## Results
- `node --test`: **410** passing (387 before; new: relative URLs 2, serve 8, build 7, zip 3, debug version 3).
- `npm run e2e`: **185** specs passing (184 plus `e2e/version.spec.mjs`). `npm run e2e:dist` against a fresh build: **185** passing.
- `npm run release` ran end to end: 245 files (244 since dropping `.nojekyll`), 4.3 MB in `dist/` (the brief's 6 MB counted the repo's runtime folders before the post-M15 tidy-up; the data files are smaller now); the zip is 1.6 MB. macOS `unzip -t` accepts it, and its unzipped contents match `dist/` exactly (`diff -r`).

## Deviations and findings
- **Two specs fetched `data/countries.json` relative to the page,** which 404s in a build (the data lives in `dist/<version>/data/`). A new helper, `loadCountries(page)` in `e2e/helpers.mjs`, resolves it next to the page's `js/main.js`, as the game does. `countryNames` and the save/Continue spec use it.
- **The debug panel only asks for `version.txt` from a build.** From source the file doesn't exist, and the 404 would log a console error, which fails every spec. `inVersionedFolder()` compares the module's folder with the page's: under `<page>/<version>/js/` it fetches `version.txt`, from source it shows `dev` without a request. The answer must look like a version (`[\w.-]{1,64}`), so a host's HTML 404 page served with status 200 also shows `dev`.
- **`flagUrl` now returns an absolute URL** (`new URL('../flags/ml.svg', import.meta.url).href`) rather than `flags/ml.svg`. No spec compared `src` exactly; the unit test checks it against the `flags/` folder's URL.
- **The resolver in `serve.mjs` is exported and pure** (`resolveRequest`, `normalizeBase`, `parseArgs`), and the server starts only when the file is run directly, so the tests import it without opening a port. A malformed escape or a NUL byte gets 404; `..`, plain or encoded, gets 403 or 404 and never a file.
- **The build refuses** a version that isn't a safe folder name and an `--out` equal to the repo root (it empties the output first).
- **Zip:** deflate level 9, UTF-8 names, Unix file mode `0644`, fixed timestamps (2000-01-01), so the same `dist/` gives the same bytes. It writes `<name>.part` and renames, so a failed run never leaves a half zip. There's also an `npm run zip` script (used by `release`).
- **`npm run release` doesn't delete earlier zips** in `release/`; a failing stage just stops the chain before a new one is written.
- **No `.nojekyll`** (the brief had one). It only matters when Pages publishes straight from a branch, which runs Jekyll; this workflow deploys through Actions, which publishes `dist/` as it is, and no runtime file starts with `_` or `.` anyway. Other hosts ignore it. Dropping it also removed the only reason to keep an old `upload-pages-artifact`.
- **Workflow:** every action is on its latest major (checked against their releases on 2026-11-28): `checkout@v7`, `setup-node@v7`, `upload-artifact@v7`, `configure-pages@v6`, `upload-pages-artifact@v5` and `deploy-pages@v5`. Their release notes show no breaking changes for how the workflow uses them. Checked by parsing the YAML (Ruby's `YAML.safe_load`) and reading it through: the deploy job `needs: build`, and the Pages artifact is only uploaded after the unit tests and the dist specs pass. Not run for real: the repo has no remote yet.

## Manual steps (Aled)
1. Create the GitHub repo, add it as `origin` and push `main`.
2. In the repo's **Settings → Pages**, set **Source: GitHub Actions**.
3. Watch the first run in the Actions tab; the site appears at `https://<user>.github.io/<repo>/`. The dist specs serve the build at `/geogame/`, but any repo name works, because every URL is relative.

## Acceptance checklist
- [x] `npm run build` makes `dist/` with only runtime files under `dist/<version>/`, plus `index.html` and `version.txt` (unit)
- [x] No root-absolute URLs anywhere in the site (unit)
- [x] The full Playwright suite passes against `dist/` served at `/geogame/` (e2e:dist, 185 specs)
- [x] The source tree still runs and passes as before with `node tools/serve.mjs` and `npm run e2e`
- [x] `npm run release` stops at the first failing stage and leaves no zip; on success it writes `release/geogame-<version>.zip`, which unzips into a working site (unit + `unzip -t` + `diff -r` against the `dist/` that passed the specs)
- [x] `?debug` shows the version (`dev` from source) (unit + spec)
- [x] The workflow file deploys only after the unit tests and dist specs pass (read-through; real run once the repo is on GitHub)
- [x] README explains building, releasing and the Pages setup
