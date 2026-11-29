# Milestone 21: as-built notes

Companion to `design/milestone-21.md` (the brief; treat this milestone as ✅ Done). Commits: 1 `pick-round.js`, 2 the setting, 3 the any-order logic, 4 play wiring and specs, 5 docs.

## Results
- `node --test`: **556** passing (523 before M21; new: `pick-round`, and any-order cases in `name-country`, `settings`, `stats`, `setup-rows`).
- `npm run e2e:dist`: **346** passing (333 before; new specs `name-any-order` (11 cases) and `touch-name-any-order` (1)). `npm run e2e` passed the same suite apart from `topic-flow`, which listed Name the country's rows without the new Order row and was updated.

## What changed from the brief
- **`isAnyOrder(settings)`** (`js/settings.js`) is `mode === 'name' && anyOrder`. The `anyOrder` key is kept in the prefs when you switch to another mode and back, but it only means something in Name the country; `hasCountdown`, `bestKey`, `describeSettings` and the dock all go through it.
- **`dockRows(mode, anyOrder)` and `settingsRows(mode, anyOrder)`** take the option as a second argument (default Off), so the existing one-argument calls and `settingsRows` shape are unchanged. The Order row sits after Level.
- **`pick-round.js` has `fallback`.** Match the flags passes `fallback: true` (nothing selected → the first unresolved flag is current, as before); Name any order passes nothing (nothing selected → no current country). It also exports `newPickData` and `validatePickData`; `flag-match.js` keeps only its tray, `click` and `drop`.
- **Easy's kept choices drop countries done since.** Choices are drawn when a country is selected and kept; when you come back, any that have been done in the meantime are left out (so the buttons keep narrowing; the answer is always there). A country that was drawn with 4 buttons can therefore come back with fewer.
- **Typing a country that isn't in the game** (Hard, a count below the region's size) is an ordinary wrong guess, as in the in-order game. Only countries *done* in this game say "Already named", including ones revealed as missed.
- **Medium's list is the game's countries still to do** (it no longer lists every country). `game.remaining` gives them; the panel sorts A–Z.
- **The dock while nothing is selected** shows only the progress bar and `Click a country to name it` (a smaller, muted prompt style, `.gp-prompt-hint`), with the answer controls, tries dots and label hidden and Skip disabled. Selecting brings them back. `setNoSelection` in `game-panel.js`.
- **Review and practice** in any order grey everything except the review's countries (the same `restrictToGame` as a count below the region's size).
- **Debug hook:** `__geogame.select(id)` returns true when the country became the selected one (false for anything else, and in every other game). `target()` is the selected country or `null`, as briefed.
- **Specs** pick countries from the page itself: the game's countries are the ones in the region not greyed (`gameIds` in `e2e/helpers.mjs`); real clicks go to ones the browser can reach (an island or microstate can be under a map button), and the debug hook selects the rest. `chooseSettings` takes `anyOrder`.

## Known quirks
- **The selection can sit under the dock.** The camera doesn't move on a selection (as briefed), and the dock grows upwards when a country is selected (the list, buttons or text box appear), so a country near the bottom of the map can end up behind it. Zoom or pan to see it; the highlight is on it. A later tweak could pan only when the selected country would be covered.
- The progress bar's "N of M" label counts the next country even when nothing is selected, as it always has between countries.
