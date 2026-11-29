# Geography Game

A browser game for learning the world's countries, flags and capitals. Vanilla JS, CSS and HTML, no runtime dependencies, runs as a static site.

## Run it

ES modules don't load over `file://`, so serve the folder with the bundled server (Node built-ins only):

```
node tools/serve.mjs        # or: node tools/serve.mjs 8080
```

Then open http://localhost:8000/. Any static server works.

## Play it

Pick a topic (**Countries**, **Flags** or **Capitals**), choose a way to play and its settings, then press **Play**. Modes include Find the country, Name the country, Name the flag, Pick the flag, Match the flags, Name the capital and Find the capital, most with Easy / Medium / Hard levels.

- Drag to pan, scroll or pinch to zoom, `0` to reset. Esc pauses.
- Progress saves automatically; **Continue** picks a game back up.
- Missed countries can be replayed in a review round; bests and stats are kept per set of options.

Full rules and settings: [docs/gameplay.md](docs/gameplay.md).

## Develop on it

```
node --test                          # unit tests, no install needed
npm install
npx playwright install chromium      # once
npm run e2e                          # browser tests (Playwright)
npm run build                        # → dist/
npm run release                      # tests → build → dist specs → release zip
```

- Code is in `js/`, styles in `css/`, data in `data/`, flags in `flags/`, build and data scripts in `tools/`.
- Open `/?debug` for a debug panel, and `/?seed=42` for a fixed country order.
- The only npm dependency is the dev-only `@playwright/test`; the site itself has none.

More detail (testing, deploying, debug mode, save format, regions, map and capitals data): [docs/development.md](docs/development.md). Design docs and milestone notes: [docs/README.md](docs/README.md).

## Data

Country outlines from [Natural Earth](https://www.naturalearthdata.com/) (public domain). Flags from [hjnilsson/country-flags](https://github.com/hjnilsson/country-flags); see `flags/CREDITS.md`.
