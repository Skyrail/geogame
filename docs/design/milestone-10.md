# Milestone 10: Review round

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-9.md` + `design/milestone-9-notes.md` for what existed before (M9 is ✅ Done, including the clean-clone `npm run e2e` on Aled's machine).

**Status: ✅ Done** (as-built notes: `design/milestone-10-notes.md`).

## Goal
When a game ends, offer a short **review round** of the countries you struggled with: the ones you **missed** and the ones you only found **after a wrong try** ("shaky"). Same mode and settings, just those countries. Play it once; if anything is still missed or shaky, the end screen offers **Review again**.

This is the first milestone built with the M9 workflow: **each step ships its own specs** (`e2e/`) and unit tests (`tests/`), and the acceptance checklist says which covers what. The built-in browser is only for a quick look at the new end-screen parts.

## Starting point (end of M9, after the `adfcbe7` refactor)
- `js/modes/round.js`: `newRoundData(countries, { rng, limit })`, `validateRoundData`, `createRound`; `round.results` → `[{ id, outcome: 'found' | 'missed' | 'unreached', tries }]`.
- `main.js`: `MODES[mode].create(pool, settings, rng)` and `.restore(data, settings)`; `showEnd()` clears the save, then calls `endPanel.showEnd(...)`; **Play again** → `exitToStart()`.
- `js/ui/end-panel.js`: title, settings line, summary rows, Missed list (+ Not reached when ended early), **Play again** (`#ep-again`).
- Save (`geogame.v1.game`, `v: 1`): `{ v, savedAt, seed, settings, elapsedMs, game }`.
- `window.__geogame` (`?debug`): `target()`, `choices()`, `settings()` (the settings line).

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages. Static site, desktop first, Chromium for specs.
- **No new save version.** New save fields are optional and validated; a save without them is a normal game.
- Modes stay pure (no DOM); the review logic that can be pure lives in `round.js`.
- One numbered step = one commit, with its specs and unit tests in the same commit.

## Decisions
| Topic | Decision |
|---|---|
| Review set | Countries with outcome `missed`, plus `found` with `tries ≥ 2` ("shaky"). `unreached` are left out. A 1-try game can't have shaky countries. Pure helper `reviewIds(results)` in `round.js`, in play order. |
| Where it's offered | End screen: a **Review N countries** button (`#ep-review`, "Review 1 country" for one), placed above **Play again** and focused-next after the title. Hidden when the set is empty. |
| New end-screen list | **Took more than one try (N)**, between Missed and Not reached, built like Missed (clickable, flies to and outlines the country, flags follow the same rule as the Missed list). Shown only when the game's `maxTries > 1`; "None." when empty. |
| Settings of a review | A copy of the **ended game's** settings (mode, level, tries, timer, showFlags, region). `count` is ignored (the set *is* the game). The start card's prefs are untouched. (As built the review simply keeps the game's `settings`, so later options such as `showNames` and M14's `countdown` carry over too.) |
| Order | The set shuffled with the game's rng (`mulberry32(seed)` under `?seed`, else `Math.random`), so specs are deterministic. |
| Region | Same grey-out and camera frame as the ended game. Only the review countries are asked. |
| Choice pool | **Distractors still come from the region's pool**, not the review set (a 3-country review still needs 3 nearby wrong answers in Easy; Pick the flag's look-alikes and top-ups as now). Done with a new `only: ids` option on `newRoundData` (filter the order, keep the pool). |
| Saving | Two optional top-level save fields: `kind` (`'game'` default, `'review'`) and `round` (integer ≥ 1, reviews only). `loadGame` validates them; anything else → `'game'`. M11 adds `kind: 'practice'`, so keep it a small enum, not a boolean. (Now `KINDS = ['game', 'review', 'practice']` in `store.js`; since M13 the check lives in `normaliseSave`, shared by `loadGame` and the importer.) |
| Labels | Settings line (end screen, debug, `__geogame.settings()`): `Review · Find the country · Europe: 7 countries · 3 tries · timer on`; the second review is `Review 2 · …`; World reads `Review · Find the country · 7 countries · …`. Start card: `Game in progress (Find the country, review): 2 / 7 found · 1 missed · 0:41`. (Since M14 a timed game adds `· 20 s per country` to the settings line and `, 20 s per country` to the saved line; the `, review` / `, practice` suffix is now `kindTag` in `settings.js`.) |
| End-screen titles | Review finished: **Review done!**; ended early: **Review ended**. Empty Missed list after a finished review: "None. All cleared!". |
| Review again | Same rule on the review's own results; `round + 1`. |
| Timer | Starts from 0 (shown only if the game had it on). |
| Play again / Exit | As now: back to the start card; the review set is gone. (M11's per-country record and "Practise your weakest" give it a life after that.) |
| Bests | Reviews never set a best (M11 relies on `kind`). |

## Bug fixed first: Continue's choice pool
`MODES[mode].restore(data, settings)` passes **all 198 countries** as the pool, so after Continue a regional Name the country (Easy) or Pick the flag (Easy) game picks nearby distractors from outside the region (Medium/Hard top-ups are already world-wide by design). Fix: `restore` gets the region's pool (`countriesInRegion(settings.region)` plus any saved order ids, as `applyRegion` already does); `all` stays the 198.

## Deliverables
```
js/modes/round.js            // reviewIds(results); newRoundData(..., { only })
js/modes/find-country.js, name-country.js, flag-pick.js   // pass `only` through create; restore takes the region pool (as built: `restorePool` in js/regions.js, called from main.js's `gameMode`)
js/store.js                  // kind / round in the save, validated
js/settings.js               // describeSettings(..., { kind, round }) prefix
js/ui/game-panel.js          // formatSavedLine: ", review"
js/ui/end-panel.js           // shaky list, Review button, review titles
js/main.js                   // restore pool fix, startReview(ids, round), Continue/Review again (now startReview → startFixedSet → beginGame, shared with practice and New game)
index.html, css/main.css     // #ep-review
tests/*.test.mjs             // reviewIds, only, save fields, labels, end panel (fake DOM), restore pool
e2e/review.spec.mjs          // + small additions to end-screen/save-continue specs
README.md
```

## Steps
1. **Fix: Continue keeps the region's choice pool.** ✅ (`6d7b2b0`) `restore` gets the region pool. Unit test: a restored Easy Name game in `western-africa` only ever offers ids from that region. Spec: Western Africa, Name the country (Easy), answer one, reload, Continue, Next ×3: every `__geogame.choices()` id is in the region.
2. **Round: `reviewIds` and `only`.** ✅ (`354049b`) Pure helper + option, passed through each mode's `create`. Unit tests: missed + shaky in play order, unreached excluded, empty set; `only` keeps the pool for choices (Easy choices for a 1-country review still has 4 buttons).
3. **Save fields and labels.** ✅ (`ac61cc3`) `kind`/`round` in `saveGame`/`loadGame` (bad values → normal game), `describeSettings` prefix, `formatSavedLine` suffix. Unit tests for each, including an M9-shaped save (no fields) → normal game.
4. **End panel.** ✅ (`b2ba0a7`) "Took more than one try" list, **Review N countries** button, review titles and "All cleared!". Unit tests with the fake DOM (button hidden for an empty set, singular label, list hidden when `maxTries` is 1). Quick look in the built-in browser.
5. **Wiring.** ✅ (`4c04f13`) `startReview` in `main.js` (settings copy, region, `only`, fresh timer, `kind`/`round` saved), Continue of a review, Review again. Specs in `e2e/review.spec.mjs`, Europe, 10 countries, 3 tries, timer off:
   - a game with one miss and one shaky ends → button reads **Review 2 countries**, both lists show the right country;
   - Review → settings line starts `Review ·`, only those 2 are asked (`__geogame.target()`), the region is still greyed out;
   - review with a miss → **Review again (…)**, settings line `Review 2 ·`; a clean review → "None. All cleared!" and no Review button;
   - mid-review reload → card says `(…, review)`, Continue resumes the review;
   - perfect first-try game → no Review button; 1-try game → no "Took more than one try" list;
   - one review per mode (Find, Name Easy, Name the flag, Pick the flag Easy), and a 1-country Easy review still shows 4 choices.
6. **Docs.** ✅ (`4c04f13`) README (Review round), `first-steps.md` (M10 row, M10 changes, game summary), `design/milestone-10-notes.md`.

## Acceptance checklist
- [x] Continue in a regional Easy game only offers in-region choices (unit + spec)
- [x] `reviewIds` = missed + shaky, no unreached (unit)
- [x] End screen shows the shaky list (if tries > 1) and **Review N countries** (if N ≥ 1) (unit + spec)
- [x] A review asks only the set, keeps mode/level/tries/timer/flags/region, ignores count (spec)
- [x] Distractors come from the region pool, even in a tiny review (unit + spec)
- [x] Settings line and saved line say Review / Review 2 (unit + spec)
- [x] Review again works; a clean review says "All cleared!" with no button (spec)
- [x] Save/Continue of a review; an M9 save still continues as a normal game (unit + spec)
- [x] All four modes can review (spec)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [ ] New end-screen parts look right at 1280 × 720 with a long list (look): not checked (see the notes)

## Out of scope (later)
Reviewing after Play again or from history (M11's "Practise your weakest" covers the need), spaced repetition, reviewing in a different mode, a review of unreached countries.
