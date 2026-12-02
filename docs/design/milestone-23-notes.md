# Milestone 23 notes: Cloudflare hosting, terrain built in the cloud

Brief: `milestone-23.md`. Status: workflows and config written and unit-tested; the Cloudflare setup, the first CI terrain build and the cut-over are done by hand afterwards (see "Still to do").

## Differences from the brief
- The R2 bucket is **`30kft-prod-geo-game-assets`** (the brief said `geogame-assets`).
- The secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` were already in GitHub Actions.
- The Worker `geogame` is created by hand (dashboard, or a first `wrangler deploy` after `wrangler login`), because a scoped token can't create a Worker.
- The custom-domain `routes` entry was added after the workers.dev copy was checked (headers and terrain URL correct), as in step 5 of the brief.
- The sources moved: NASA's `eoimages` host no longer connects, so `tools/terrain-sources.json` uses `assets.science.nasa.gov` (sizes checked).
- The secrets live in the GitHub environment `geogame-cloudflare`, which every Cloudflare job names.
- A push made with `GITHUB_TOKEN` starts no other workflow, so `terrain-build.yml` starts `deploy.yml` itself (`gh workflow run`, needs `actions: write`) when it ran on `main`. `deploy.yml`'s job runs only on `refs/heads/main`.
- `pages.yml` is **not deleted yet**: the brief only removes it once geo.30kft.co.uk has been checked.
- Step 1 also fixed two e2e things: the tile-request regexes in `e2e/terrain.spec.mjs` allow the build's version folder, and `e2e/play-dock.spec.mjs` expected a 6 px countdown bar after the bar became 10 px.

## Not verified here (needs the real accounts)
- The NASA URLs in `tools/terrain-sources.json` follow NASA's image-record pattern; the sandbox had no network, so they were not fetched. Sizes and SHA-256 are from the local copies the tiles were first built from, and the workflow refuses a download that doesn't match.
- The Wrangler version pinned in the workflows (`wrangler@4.20.0`) and the `r2 object get/put --remote` flags were written from memory of Wrangler 4; the first run of each workflow is the test.
- The YAML parses, but no workflow has run. Runner time and peak memory for the terrain build are to be recorded below after the first run.

## Terrain build in CI (fill in after the first run)
- Runner: ubuntu-latest (public repo), 4 cores, 16 GB.
- Time: 1 261 s for the build step (22 min for the whole job)  Peak memory: 5.1 GB  (the step summary prints both; lower `--workers` if memory is short.)
- Tar size and file count: ?

## Still to do, by hand
1. Merge `terrain-background` into `main` (workflows must be on the default branch).
2. Zone, bucket, Worker, token: `docs/development.md` ("One-time setup"). Run **Terrain sources to R2**, then **Build terrain** on `main`. The first push to `main` fails its deploy (no `terrain.version` yet); that is intended.
3. Check workers.dev (game, terrain at every level, `curl -I` on `index.html`, a code file and a tile), uncomment `routes`, deploy, check geo.30kft.co.uk.
4. Delete `.github/workflows/pages.yml` and turn Pages off.
