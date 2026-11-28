# Milestone 10: as-built notes

Companion to `design/milestone-10.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M10 changes" in `design/first-steps.md`.

## Steps
1. `6d7b2b0` Continue keeps the region's choice pool (`restorePool` in `regions.js`: the region's countries plus the saved order's ids).
2. `354049b` `reviewIds` and `only`.
3. `ac61cc3` Save fields and labels.
4. `b2ba0a7` End panel: shaky list, Review button, review titles.
5. `4c04f13` Wiring in `main.js` (`startReview`, Continue of a review, Review again) with `e2e/review.spec.mjs`.
6. `4c04f13` Docs (README, `first-steps.md`, these notes).

## Results
- `node --test`: **259** passing. `npm run e2e`: **59** specs passing (49 before this step, 10 new in `review.spec.mjs`). No `waitForTimeout`.

## Deviations and findings
- **`panel.show()`** was added to `game-panel.js` (still called by `main.js`'s `beginGame`): only the start card's Play/Continue un-hid the game panel, so a review started from the end screen showed the map with no panel. Find reviews work through the map, so only the Name (Easy) and Pick the flag specs caught it (`#gp-easy` not visible).
- **`end-screen.spec.mjs`** found the Not reached list by position (`nth(1)`); step 4 put the new list there. It now finds it by heading.
- **Specs** retry the correct click with `toPass()`: after a skip the camera is still flying back, so a country may not be clickable for a moment. The wrong click tries each European country until one is on screen. (Both now live in the shared `playRound` / `answerWrongly` helpers in `e2e/helpers.mjs`.)
- The first review is round 1 (`Review ·`); `Review 2 ·` is the review of a review, as the brief's labels say.

## Acceptance checklist
- [x] Continue in a regional Easy game only offers in-region choices (unit; step 1)
- [x] `reviewIds` = missed + shaky, no unreached (unit)
- [x] End screen shows the shaky list (tries > 1) and **Review N countries** (unit + spec)
- [x] A review asks only the set, keeps the game's settings and region (spec)
- [x] Distractors come from the region pool in a 1-country Easy review: 4 choices (unit + spec)
- [x] Settings line and saved line say Review / Review 2 (unit + spec)
- [x] Review again works; a clean review says "All cleared!" with no button (spec)
- [x] Save/Continue of a review (spec); an M9-shaped save is a normal game (unit)
- [x] All four modes can review (spec)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [ ] New end-screen parts look right at 1280 × 720 with a long list (look): **not checked**, needs a visual pass.
