# Milestone 3: "Find the Country" Loop

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-2.md` + `design/milestone-2-notes.md` for what exists.

**Status: ✅ Done** (`23ce2af` … `1c786c9`, then `b7bc814`). Changes from the brief are under "M3 changes" in `first-steps.md`: revealed countries are **red** (not amber) and stay red, the reveal says "Here is X", and colours live in `css/theme.css`. Later changes are noted in place as *(Since …)*.

## Goal
The first playable game. A start screen leads into "Find the country": a name appears, the player clicks the map, and gets green (correct), a red flash with "X km out" (wrong), a subregion hint after the 2nd miss, and an amber reveal after the 3rd. The camera flies to revealed countries and the player presses **Next**. A live counter shows found / missed. There's no timer, saving or proper end screen yet (M4).

## Starting point (end of M2)
- `<svg>` fires `countryclick` with `detail: { id, lonLat }`. Ocean click → `id: null`. Outside the Equal Earth outline → `lonLat: null`. Drags never fire it.
- `setCountryState(svg, id, 'hover' | 'correct' | 'missed' | 'wrong' | null)` colours every path and microstate circle with that id. CSS for all four states exists. Hover never overwrites a non-hover state.
- `distanceToBorderKm(lonLat, polygons)` in `js/geo/distance.js` (0 when inside).
- `main.js` owns a `view` controller: `view.state`, `view.size()`, `view.set(next)` (rAF-coalesced), `view.onChange(fn)`. Pure view maths in `js/map/viewport.js` (`W`, `H`, `wrapX`, `normalise`, `zoomAt`, …).
- `?debug` readout in `js/debug.js`. Tests: `node --test` (not `node --test tests/` on Node 22).

## Hard rules (unchanged)
- Vanilla JS (ES modules), CSS, HTML. No npm packages, CDNs or third-party code.
- Node built-ins only for tools and tests.
- Static site. Desktop first, Pointer Events throughout.
- One numbered step below = one commit.

## Decisions
| Topic | Decision |
|---|---|
| M3 / M4 line | M3 = loop + live `found · missed` counter. Timer, score, `localStorage` and the end screen are M4 |
| Start | Start overlay with a **Play** button. Each Play starts a fresh shuffled game. Reload = new game (no saving yet; M4 added saving and Continue) |
| What costs a try | **Only clicks on a country** (path or microstate ring) that isn't already green/amber. Ocean clicks, clicks outside the map outline and clicks on coloured countries are **silently ignored** |
| Wrong click | Clicked country flashes red for ~1 s, then back to neutral. "X km out" stays until the next counted click |
| Repeat wrong click | Clicking the same wrong country again **does** cost another try (it's a deliberate click) |
| Hint | After the **2nd** miss, show the UN **subregion** (e.g. "Western Africa", "Caribbean"). Text only, no map tint |
| Reveal | After the 3rd miss (or Skip): country turns amber, camera **flies to it**, a **Next** button (or Enter) moves on |
| Skip | A Skip button: reveal amber, count as missed. Same flow as a 3rd miss |
| Correct | Green, short "✓ Peru" message, next name appears **immediately** (no camera move, no Next). *(Since `803bb53`, after M5: the camera flies back to the home view.)* |
| Order | Random shuffle per game. `?seed=N` makes it deterministic (for testing) |

## Deliverables
```
tools/build-map.mjs        // CHANGED: add subregion to each country
data/countries.json        // REGENERATED
js/map/viewport.js         // CHANGED: fitBox(), lerpView()
js/map/fly-to.js           // NEW: animated camera move, cancellable
js/modes/find-country.js   // NEW: pure game logic (no DOM)
js/ui/game-panel.js        // NEW: prompt, tries, message, hint, status, buttons, start overlay
js/main.js                 // CHANGED: start → game wiring, applies results to the map
index.html, css/main.css   // CHANGED: panel + overlay markup and styles
tests/find-country.test.mjs
tests/viewport.test.mjs    // CHANGED: fitBox / lerpView cases
tests/data.test.mjs        // CHANGED: subregion check
```

## 1. Data: subregion
- In `build-map.mjs`, copy Natural Earth's `SUBREGION` into each country as `subregion`. For merged features (Somaliland → Somalia, N. Cyprus → Cyprus), keep the target's value.
- **Don't use `CONTINENT`**: it's `Seven seas (open ocean)` for Maldives, Mauritius and Seychelles. `SUBREGION` is clean for all 198 (checked). Cyprus is "Western Asia" (UN M49): correct, not a bug.
- Regenerate `data/countries.json` with the same source file and the same 0.005° tolerance. The diff should only add `subregion` fields.
- Data test: every country has a non-empty `subregion`, and none start with `Seven seas`.

## 2. Viewport: fit + interpolate (`viewport.js`, pure)
- `fitBox([x0, y0, x1, y1], clientW, clientH, { pad = 0.25, maxZoom = 10 })` → `{ cx, cy, zoom }`. Centre on the box; choose the zoom where the box plus `pad` (fraction of box size on each side) fits the view. Clamp zoom to `[1, maxZoom]` and run `normalise`.
  - `maxZoom = 10` keeps some context around small countries. Microstates keep their ring, so they stay visible. Tune by eye.
- `lerpView(a, b, t)` → state. Interpolate `cx` along the **shortest wrap direction** (difference wrapped into `[−W/2, W/2)`), `cy` linearly and zoom **in log space**. Result goes through `wrapX`.
- Box for a country: bounding box of its **largest ring** in projected map units (×100, y negated), the same measure `selectMicrostates` uses. This stops Russia's or Fiji's ±180° split pieces giving a world-wide box. Add a `countryBox(country, projection)` helper in `render.js`, reusing the existing measurement code.
- Tests: `fitBox` of a tiny box gives `maxZoom`; of the whole world gives 1; the box centre becomes the view centre. `lerpView` at t=0/1 equals the endpoints; crossing the seam (`cx = W/2 − 5` → `−W/2 + 5`) moves ~10 units, not ~W; zoom at t=0.5 between 1 and 16 is 4.

## 3. Fly-to (`js/map/fly-to.js`)
- `flyTo(view, target, { duration = 700 })` → returns `cancel()`. Drives `view.set(lerpView(start, target, ease(t)))` from its own rAF loop with ease-in-out.
- **Cancels** on user input: `pointerdown` on the SVG, `wheel`, and the zoom keys/buttons. `main.js` listens and calls `cancel()`, so `input-mouse.js` stays free of game knowledge.
- Respect `prefers-reduced-motion`: jump straight to the target.

## 4. Game logic (`js/modes/find-country.js`, pure)
No DOM, no map calls. The shell turns results into colours and text, so the whole loop is testable in Node.

```js
createFindCountry(countries, { rng = Math.random, distanceFn = distanceToBorderKm })
// (now also maxTries (M4), limit (M5), hints (M6) and only (M10); built on js/modes/round.js since M7)
// → game object:
game.current           // country object, or null when complete
game.triesLeft         // 3, 2, 1 (maxTries … 1 since M4)
game.hint              // subregion string or null
game.phase             // 'asking' | 'revealed' | 'complete'
game.stats             // { found, missed, total, remaining } (+ firstTry since M4)
game.click(id, lonLat) // → result (see below)
game.skip()            // → { type: 'revealed', id, reason: 'skipped' }
game.next()            // 'revealed' → next country (or 'complete')
game.isComplete()
```
- Order: Fisher–Yates shuffle with the injected `rng`. Add a tiny seeded PRNG (e.g. mulberry32) in `js/rng.js` for `?seed=N` and tests.
- `click` results:
  - `{ type: 'ignored' }` when `id` is null, the country is already found/missed, or the phase isn't `asking`.
  - `{ type: 'correct', id }` → `found++`, then **auto-advance** to the next country (phase stays `asking`, or becomes `complete`).
  - `{ type: 'wrong', id, km, triesLeft, hint }` → `km` from `distanceFn(lonLat, target.polygons)` (`null` if `lonLat` is null, as a guard). `hint` is set from the 2nd miss on. *(Since M4: on the last try, which is the 2nd miss with the default 3 tries.)*
  - 3rd miss: same result with `triesLeft: 0, revealed: true`; the game moves to `revealed` and `missed++`. *(Now also `targetId`.)*
- `next()` only works in `revealed`. `skip()` only works in `asking`.
- Tests (seeded): same seed → same order, and all 198 appear exactly once; a correct click advances and counts; ignored cases change nothing (null id, found country, wrong phase); 2nd miss sets the hint to the target's subregion; 3rd miss → revealed + missed count; skip counts as missed; `next` advances; a full run reaches `complete` with `found + missed = 198`; distance uses the injected `distanceFn`.

## 5. UI (`js/ui/game-panel.js`, `index.html`, `css/main.css`)
Plain DOM, no maths. Small setters: `showStart(onPlay)`, `setPrompt(name)`, `setTries(n)`, `setMessage(text, kind)`, `setHint(text)`, `setStats({ found, missed, total })`, `showNext(onNext)`, `hideNext()`, `showComplete(stats, onPlayAgain)`. *(Since then `showStart` takes an options object (M4), `setTries(left, max)` (M4), `setStats(stats, ms)` and `setMessage(text, kind, flag)` (M8) gained arguments, and `showComplete` went when M4's end panel replaced it.)*

**Prompt panel** (top centre, over the map; doesn't block map clicks outside its own box):
```
Find:  Peru                       ● ● ○
Hint: South America
412 km out                     [Skip]
```
- Tries as 3 dots (filled = left). Message line: `412 km out` (red), `✓ Peru` (green), `It was Peru` (amber) on reveal. *(As built: `Here is Peru`, red.)*
- Distances: `Math.round(km).toLocaleString('en-GB')` + ` km out` (`formatKm`; the number part is `formatKmNumber` in `js/util.js` since the post-M15 refactor). Under 1 km (possible when a microstate ring sits over the target, e.g. target Italy, click the Vatican ring) shows `under 1 km out`.
- On reveal, Skip is replaced by **Next →**. Enter also triggers Next, and focus moves to the Next button.
- The message line has `aria-live="polite"`.

**Status line** (under the prompt): `12 / 198 found · 3 missed`. M4 adds the timer here (`formatStats`).

**Start overlay:** a centred card over a dimmed map: title "Find the country", one line ("Click each country as its name appears. 3 tries each."), and an autofocused **Play** button. *(Since M7 the title is the selected mode's name and the line comes from `introText(mode, maxTries)`.)*

**Complete (placeholder for M4):** when all 198 are done, the prompt says "All done! 180 found · 18 missed" with a **Play again** button. M4 replaces this with the real end screen. *(Done: M4's end panel.)*

## 6. Wiring (`main.js`)
- On load: render the map as now, then `showStart`. Play → reset all country states to null, reset the view, create the game (seeded if `?seed=N`), show the first name.
- Listen for `countryclick`, pass `id, lonLat` to `game.click`, and apply the result:
  - `ignored` → nothing.
  - `correct` → `setCountryState(id, 'correct')`, message `✓ Name`, update stats, show the next prompt (tries reset, hint cleared).
  - `wrong` → `setCountryState(id, 'wrong')`, then after ~1 s back to `null`. Update tries, message and hint.
  - `revealed` (3rd miss or skip) → target `'missed'` (amber), message `It was Name`, `flyTo` its box, show Next. *(As built: red, `Here is Name`.)*
  - Next → `game.next()`, cancel any running fly-to, show the next prompt. **Don't** move the camera back; the player keeps their view. *(Since `803bb53`, after M5: Next flies back to the home view, the region's frame since M6.)*
- Flash timers must not clobber states: one timer per id, and on expiry only clear if `data-state` is still `wrong`. *(Since M8 it puts back the colour the country had before the flash, green or red, rather than clearing it.)*
- Debug panel keeps working. Add the current target id (to play quickly by hand) and the seed.

## Acceptance checklist
*Signed off at the time; the individual checks below were not recorded, so they stay unticked.*
- [ ] Start overlay appears on load; Play starts a game with no countries coloured.
- [ ] Clicking the right country turns it green, counts it and shows the next name straight away.
- [ ] A wrong country flashes red ~1 s and shows "X km out" with a sensible distance (spot-check: target France, click central Germany ≈ 250–450 km).
- [ ] Ocean clicks, clicks outside the map and clicks on green/amber countries do nothing and cost no try.
- [ ] After the 2nd miss the subregion hint appears; it clears on the next name.
- [ ] After the 3rd miss (or Skip) the country turns amber (red, as built), the camera flies to it (including microstates such as Tuvalu, and across the seam such as Fiji/Kiribati), and Next / Enter moves on. Pan/zoom during the flight cancels it cleanly.
- [ ] Clicking a microstate ring counts as that microstate (correct or wrong).
- [ ] Counter reads `N / 198 found · M missed` and is right after correct, wrong, reveal and skip.
- [ ] `?seed=42` gives the same order every time. A full game reaches "All done" with found + missed = 198.
- [ ] `prefers-reduced-motion` jumps instead of flying.
- [ ] `node --test` passes. No console errors.

## Suggested commit order
1. Data: `subregion` in `build-map.mjs`, regenerate, data test.
2. `viewport.js`: `fitBox`, `lerpView` + tests; `countryBox` helper.
3. `find-country.js` + seeded RNG + tests.
4. `fly-to.js` (cancellable, reduced motion).
5. `game-panel.js` + markup/CSS: prompt, tries, message, hint, stats, Skip/Next, start overlay (static, not wired).
6. Wire in `main.js`: Play → game, click results → colours/messages, flash timers, reveal + fly + Next, complete placeholder.
7. Debug additions (target id, seed), `?seed` in README, tick the checklist.

## Out of scope (M4+)
Timer, scoring, `localStorage` save/resume, the real end screen, review-missed round, touch gestures, other modes, labels, sounds.
