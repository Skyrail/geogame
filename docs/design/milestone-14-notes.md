# Milestone 14: as-built notes

Companion to `design/milestone-14.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M14 changes" in `design/first-steps.md`.

## Commits
1. `7048c3a` Pure pieces: `js/countdown.js`, `round.timeout()`, settings and the best-key segment. 2. `63c1317` The Time per country option (not wired). 3. `2bf155c` Wiring, the bar, save/restore and the fake-clock specs. 4. `ad231ac` Docs.

## Results
- `node --test`: **369** passing. `npm run e2e`: **128** specs passing (111 at M13, plus `countdown-option.spec.mjs` and `countdown.spec.mjs`). No `waitForTimeout`.

## Deviations and findings
- **One countdown per country is keyed by the country's id** (`countdownId` in `main.js`): `syncTimer` creates a fresh countdown whenever the asked country isn't the one it was made for, so a correct answer, Next, a new game and a review all restart it without separate reset calls; Continue sets the id itself so the restored time survives. The countdown's `reset()` was never called by the shell and was later removed (`4454e91`).
- **Saved time is only written for the country it belongs to.** Just after a correct answer the save already points at the next country while the countdown is still the last one's, so `persist()` omits `countdownMs` then and Continue starts a full countdown.
- **`normaliseSave` validates `countdownMs`** against the game's own countdown (a timed game, 0 ≤ ms ≤ total); the loaded save always has `countdownMs` (null when absent or bad), so import fixtures carry it.
- **Expiry is checked every 100 ms** by its own interval (the game timer's stays 250 ms), so a time-out lands close to zero.
- **"Time's up!" is the same prefix in every mode**, including Find, which otherwise says "Here is Kenya": it reads `Time's up! It's Kenya` as the brief shows. Name the capital says `Time's up! It's Nairobi`.
- **Reduced motion:** `countdownView(..., stepped)` makes the bar follow whole seconds; the CSS transition is only added under `prefers-reduced-motion: no-preference`. Playwright runs with reduced motion on, so the specs assert the stepped values.
- **Screen readers:** a visually hidden live region says `10 seconds left` and `5 seconds left` once each (not for a 10 s countdown's start); zero is covered by the time's-up message.
- **Start card:** the extra row needed tighter spacing (option rows 3 px apart, smaller intro and best-line margins) to fit 1280 × 720 in the tallest mode, Name the capital.
- **Fake clock:** specs install and pause Playwright's clock before the page loads and advance it by hand. A paused clock also holds `requestAnimationFrame`, so after a reveal the camera stays zoomed on the revealed country until the clock runs (the review spec runs 500 ms before clicking on).

## Acceptance checklist
- [x] `settings.countdown` normalises, is remembered, saved and shown in the settings line only when on (unit + spec)
- [x] The countdown runs per country, isn't reset by wrong answers, and freezes with pause and overlays (unit + spec; a hidden tab uses the same run rule as the timer)
- [x] Time's up reveals the country as missed in every mode, with the right message, and Next starts a fresh countdown (unit + spec)
- [x] Typed text, a filter in progress and late clicks never count after expiry (spec)
- [x] Save and Continue keep the remaining time; old saves still load (unit + spec)
- [x] Timed games have their own best keys; untimed keys and bests are unchanged (unit + spec)
- [x] Reviews and practice inherit the countdown and never set a best (spec for reviews; practice uses the same path with the card's settings)
- [x] The bar and seconds are readable, turn red in the last 5 s, step under reduced motion and don't spam screen readers (spec + screenshots)
- [x] Every existing spec passes with the countdown Off; no `waitForTimeout`
- [x] `node --test` and `npm run e2e` pass
- [x] The Options section and the countdown bar look right at 1280 × 720 (screenshots)
