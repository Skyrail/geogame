# Milestone 23: Hosting on Cloudflare, terrain built in the cloud

Build brief for an LLM coding agent. Read `design/milestone-16.md` (dist/, versioned folder, release, GitHub Pages), `development.md` ("Building and deploying" and "Terrain background") and the top of `tools/build-terrain.mjs`.

**Status: Planned.** Starts from the `terrain-background` branch (the terrain layer and its build live there).

## Goal
The game goes live at **https://geo.30kft.co.uk**, served by Cloudflare instead of GitHub Pages, **with the terrain background**. The terrain tiles (about 7 200 files, 94 MB) and their source pictures (about 400 MB of NASA JPEGs) never go into Git. The sources live in **Cloudflare R2**, the tiles are built **in CI** when asked for and stored in R2 as a versioned bundle, and every deploy puts the pinned bundle into the site. **Nothing has to run on a laptop**: getting the sources, building the tiles and deploying are all GitHub Actions workflows.

## Why not a Cloudflare Worker for the terrain build
A Worker has 128 MB of memory and short CPU limits; the build needs about 4–5 GB (a 2.8 GB mosaic plus its mips) and several CPU-minutes. **Cloudflare Containers** could run it (up to 4 vCPU and 12 GiB), but they need the Workers Paid plan ($5 a month) and a Worker, a Durable Object and a container image around the job. A GitHub Actions runner does the same for free with the code already checked out, so the build runs there. Containers stay an option (see Later).

## Starting point
- `tools/build-site.mjs`: `dist/index.html`, `dist/version.txt`, `dist/<version>/` (css, js, data, flags, fonts, and `terrain/` when it exists). The version is the short commit hash.
- `js/map/terrain.js`: `terrainBase()` resolves `../../terrain/<set>/` from the code, so tiles currently land **inside** the versioned folder and every code release would change every tile URL.
- `tools/build-terrain.mjs`: needs `tools/source/bmng/august/*.jpg` (8 files, 401 MB) and `sharp`; about 2 minutes on 18 cores. `--workers` sets the pool size.
- `.github/workflows/pages.yml`: unit tests → `npm run build` → deploy `dist/` to GitHub Pages.
- `terrain/` is untracked and not in `.gitignore`; `tools/source/` is ignored.

## Hard rules
- The site stays a static site with no runtime dependencies; no new npm packages (Wrangler runs through `npx wrangler@4` in CI only, pinned, not in `package.json`).
- Every mode and feature behaves exactly as before. Paths in the build stay relative (the `e2e:dist` specs still run under `/geogame/`).
- Free plans only: Workers Free (static assets), R2 free tier, DNS. Nothing that needs a card on file.
- Secrets only in GitHub Actions secrets. No tokens in the repo or in logs.
- One numbered step = one commit, with unit tests and specs shipped alongside.

## Cloudflare: what we use and the free limits
| Service | Use | Free allowance | Our use |
|---|---|---|---|
| Workers static assets | Serves `dist/` at geo.30kft.co.uk | Requests to static assets free and unlimited; 20 000 files per version, 25 MiB per file | About 7 500 files (270 site + 7 243 tiles), largest tile 78 KB |
| R2 (Standard) | Source pictures and terrain bundles | 10 GB-month storage, 1 M writes and 10 M reads a month, no egress fees | About 0.5 GB; a few dozen operations per build or deploy |
| DNS, SSL, CDN | `30kft.co.uk` zone, certificate for `geo.` | Free plan | One zone |
| Web Analytics (optional) | Cookie-free visit counts | Free | Later |

Headroom: one more terrain level would roughly quadruple the tiles and pass the 20 000-file limit. Then the tiles move to an R2 bucket on `tiles.30kft.co.uk` (see Later).

## Decisions
| Topic | Decision |
|---|---|
| Domain | `30kft.co.uk` is added to Cloudflare as a **full** zone (its nameservers move to Cloudflare; a partial CNAME setup needs a paid plan). Before switching nameservers, check the imported records match the current DNS (mail MX, SPF/DKIM, anything else on the domain). `geo.30kft.co.uk` is a **Workers custom domain** on the `geogame` Worker; Cloudflare makes the DNS record and the certificate. |
| Hosting | A Worker named `geogame` with **static assets only** (no Worker script), `wrangler.jsonc` at the repo root: `assets.directory: "dist"`. The `workers.dev` URL stays on for previews. |
| Caching | A `_headers` file in `dist/` (written by `build-site.mjs`): `/index.html` and `/version.txt` revalidate (Cloudflare's default `max-age=0, must-revalidate`); `/<version>/*` and `/terrain/*` get `Cache-Control: public, max-age=31536000, immutable`. This finally gives returning players cached tiles (GitHub Pages sent `max-age=600`). |
| Terrain URLs | Tiles move **out of the code folder** to `dist/terrain/<terrain-version>/<set>/<z>/<x>/<y>.webp`, so a code release doesn't change tile URLs. `build-site.mjs` writes the path into a `<meta name="geogame-terrain" content="terrain/<terrain-version>/">` in `index.html`; `terrainBase()` uses it when present and falls back to `../../terrain/` (dev server, unversioned local `terrain/`). |
| Terrain version | `<terrain-version>` = the short hash of the commit the tiles were built from, plus the build flags if not default (`a1b2c3d`, `a1b2c3d-z5`). The version a deploy uses is pinned in a one-line file **`terrain.version`** at the repo root, so every deploy is reproducible and a code-only push never rebuilds tiles. |
| R2 layout | One private bucket, **`geogame-assets`** (no public access, no r2.dev): `sources/bmng/august/<file>.jpg` (the 8 NASA JPEGs) and `terrain/<terrain-version>.tar` (one uncompressed tar of the `terrain/` folder; webp doesn't compress further). One object per build keeps operations to a handful and fits Wrangler's 300 MiB upload limit. |
| Getting the sources | Workflow **`terrain-sources.yml`** (run by hand): downloads the 8 JPEGs from NASA, checks their sizes and SHA-256 against `tools/terrain-sources.json` (new, committed), and uploads any missing from R2. Run once; safe to re-run. |
| Building the tiles | Workflow **`terrain-build.yml`** (run by hand, inputs `maxzoom`, `quality`): checkout → `npm ci` → pull the sources from R2 → `node tools/build-terrain.mjs --workers <nproc>` → tar → upload `terrain/<terrain-version>.tar` → **commit `terrain.version`** to the branch it ran on (`[terrain] <version>`), which triggers a deploy. Needs `contents: write`. Fails before uploading if the build or `node --test` fails. |
| Deploying | **`deploy.yml`** replaces `pages.yml`: on push to `main` (and by hand): `npm ci` → `node --test` → `npm run build` → read `terrain.version`, `wrangler r2 object get` the tar, unpack into `dist/terrain/<version>/` → `wrangler deploy`. A missing tar fails the deploy (never ships without terrain silently). Uses `npx wrangler@4` with `--remote` for R2. |
| Secrets | `CLOUDFLARE_API_TOKEN` (scoped: Workers Scripts Edit, Workers R2 Storage Edit, and Zone Workers Routes Edit for `30kft.co.uk` only) and `CLOUDFLARE_ACCOUNT_ID`, as GitHub Actions secrets. |
| GitHub Pages | Kept running until geo.30kft.co.uk is checked, then `pages.yml` is deleted and Pages turned off in the repo settings. |
| Git | `terrain/` goes into `.gitignore`. `tools/source/` stays ignored. Local terrain builds still work as now (`node tools/build-terrain.mjs`, `npm run build` ships an unversioned `terrain/` if `terrain.version` has no matching folder). |
| Previews | Out of scope for now: deploys only from `main`. Wrangler preview URLs per branch are a later item. |

## Deliverables
```
wrangler.jsonc                              // NEW: Worker "geogame", assets from dist/, custom domain geo.30kft.co.uk
terrain.version                             // NEW: the pinned terrain bundle
tools/terrain-sources.json                  // NEW: NASA URLs, sizes and SHA-256 of the 8 JPEGs
tools/build-site.mjs                        // CHANGED: _headers, terrain meta tag, terrain/<version>/ outside the code folder
js/map/terrain.js                           // CHANGED: terrainBase reads the meta tag, falls back to ../../terrain/
.github/workflows/terrain-sources.yml       // NEW
.github/workflows/terrain-build.yml         // NEW
.github/workflows/deploy.yml                // NEW (replaces pages.yml in step 6)
.gitignore                                  // CHANGED: terrain/
tests/build-site.test.mjs, tests/terrain.test.mjs   // CHANGED: headers file, meta tag, terrainBase with and without it
docs/development.md, docs/design/first-steps.md, docs/design/milestone-23-notes.md
```

## Steps
1. **Terrain outside the code folder.** `build-site.mjs`: copy the local `terrain/` (or an unpacked bundle) to `dist/terrain/<terrain-version>/`, write the meta tag and the `_headers` file. `terrainBase()` reads the meta tag. `terrain/` into `.gitignore`. Unit tests for the rewrite, the headers file and `terrainBase` both ways; `npm run e2e:dist` passes with terrain on.
2. **Cloudflare setup (by hand, one-off; written up in `development.md`).** Add `30kft.co.uk` to Cloudflare, check the imported DNS records, switch nameservers. Create the `geogame-assets` bucket, the scoped API token and the two GitHub secrets. Commit `wrangler.jsonc`.
3. **Sources into R2.** `tools/terrain-sources.json` and `terrain-sources.yml`. Run it; the 8 objects are in R2 with matching hashes.
4. **Terrain build in CI.** `terrain-build.yml`. Run it on `terrain-background`: it finishes on a standard runner (record time and peak memory in the notes; lower `--workers` if memory is short), the tar is in R2 and `terrain.version` is committed.
5. **Deploy.** `deploy.yml`. First run deploys to the `workers.dev` URL; check the game, terrain at every level, and the response headers (`curl -I` on `index.html`, a code file and a tile). Then attach `geo.30kft.co.uk` and check it there.
6. **Cut over and docs.** Delete `pages.yml`, turn off Pages. `development.md` ("Building and deploying" rewritten for Cloudflare: the three workflows, secrets, how to rebuild terrain, how to roll back by reverting `terrain.version` or re-running a deploy), `first-steps.md` (M23 row, changes, file layout), `design/milestone-23-notes.md`.

## Acceptance checklist
- [ ] https://geo.30kft.co.uk serves the game over HTTPS; every mode works (look) and `npm run e2e:dist` passes before deploy
- [ ] Terrain shows at every level on the live site; tile URLs don't change when only code changes (spec + look)
- [ ] `index.html` revalidates; code and tiles are `immutable` for a year (`curl -I`)
- [ ] No terrain tiles or source pictures in Git; `terrain/` is ignored
- [ ] Sources, terrain build and deploy all run from GitHub Actions with nothing run locally
- [ ] A code-only push deploys in a few minutes without rebuilding tiles; a terrain build deploys by itself via the `terrain.version` commit
- [ ] Everything stays inside the free plans (Cloudflare dashboard usage after a week)
- [ ] `node --test`, `npm run e2e` and `npm run e2e:dist` pass

## Known quirks (accepted)
- `terrain-build.yml` commits to the branch it runs on; run it on `main` (or merge after) for the live site.
- A terrain build takes the runner much longer than the 18-core Mac (expect 10–20 minutes).
- Moving the zone's nameservers is the one step outside the repo; mail on `30kft.co.uk` depends on the imported records being right.

## Out of scope (later)
- Tiles served straight from R2 on `tiles.30kft.co.uk` (needed past 20 000 files, such as another zoom level; needs CORS if the canvas is read back).
- The terrain build on **Cloudflare Containers** (Workers Paid, $5 a month) instead of GitHub Actions, if the runner ever runs out of memory or time.
- Preview deploys per branch, Web Analytics, a custom 404 page.
