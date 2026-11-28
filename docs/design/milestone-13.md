# Milestone 13: Export / import

**Status: 📝 Planned (stub: shape to be decided before building; questions to ask then are listed below).**

## Goal
Download the player's data as one JSON file and load it back, so saves, settings and stats survive a cleared browser, a new machine or a different browser. Everything is validated the same way a `localStorage` value is.

## Scope notes (from "Later")
- What goes in the file: the saved game (`geogame.v1.game`), prefs (`geogame.v1.prefs`) and stats (`geogame.v1.stats`), with a file version and an export date.
- Import validates with the existing loaders (`loadGame`-style checks, `normaliseSettings`, `parseStats`); bad or unknown parts are dropped, not half-applied; it never throws.
- Static site: the download is a `Blob` and an `<a download>`; the upload is an `<input type="file">`. No server, no library.

## Questions to settle before the brief
- Where the buttons live (start card, a small menu, or the Stats panel).
- Whether importing replaces everything or merges stats (bests: keep the better; history: merge by date; per-country counts: add) with a choice.
- Whether an in-progress game is included, and what happens to one already saved here.
- Specs: Playwright download and file-chooser handling.
