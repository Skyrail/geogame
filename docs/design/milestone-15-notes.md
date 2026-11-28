# Milestone 15: as-built notes

Companion to `design/milestone-15.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M15 changes" in `design/first-steps.md`.

## Commits
1. `f17dad2` Touch gestures. 2. `6fee372` Touch targets and page behaviour. 3. `ec4967c` Narrow layout, bottom sheets, camera insets. 4. `4ce21c2` Docs. (A separate fix, `b8dd40f`, came out of step 3: `__geogame.target()` threw at the end of a capital game.)

## Results
- At M15: `node --test`: **389** passing (387 now, after the later refactor removed tests for unused functions). `npm run e2e`: **184** specs passing (still 184) across two projects: 129 on desktop Chromium and 55 on the touch project (gestures, targets, and the phone-portrait, phone-landscape, tablet-portrait and tablet-landscape layouts). No `waitForTimeout`.

## Deviations and findings
- **Upright tablets use the sheets too.** The brief switched layouts at 700 px wide. On a 768 × 1024 tablet held upright the top-centre card covered the north of the map (Europe sits at the top of the world map), so the narrow query is now `(max-width: 700px), (max-aspect-ratio: 1/1) and (max-width: 1100px)`; tablets held sideways keep the side panels. `js/layout.js` and the CSS carry the same string, and a unit test checks they match.
- **Short screens move the zoom buttons.** On a phone in landscape the right-docked panel (tall in Name the country's Medium list or Pick the flag) covered the `+` button, so under 500 px of height the buttons dock to the left edge and the padding tightens.
- **`?debug` box hidden on touch.** It overlapped the map and swallowed taps, so it is hidden on `pointer: coarse`, narrow and short screens; specs read `window.__geogame`.
- **Wide-screen framing is unchanged.** The new `viewport.fitClear` replaces `fitBeside` (a unit test shows it matches the old maths for a right inset), but the click games and the home view only use the panel's cover on narrow screens, so desktop cameras behave exactly as before.
- **Touch end events are caught on the window** so a finger whose target element was replaced mid-touch can't leave a stale pointer that would turn the next tap into a pinch; a new touch also clears any pending click suppression. (The suppression itself is now `clickSuppressor` in `js/map/click-suppressor.js`, `arm(ms)` / `disarm()`, shared with the mouse module.)
- **Hover:** the mouse module ignores touch `pointerover`, so a tap leaves no hover colour.
- **E2E helper hardening:** `playRound` now checks that each answer counted and retries the click if not (a click can land while the camera is still moving). That surfaced the `target().capital` bug above.
- **Not built, as decided:** double-tap and two-finger-tap gestures, a "rotate your device" prompt, keyboard handling beyond the browser's.

## Manual device checklist (can't be run here)
- Pinch and two-finger pan feel right on a real phone and tablet; no browser page zoom or pull-to-refresh fights the map.
- The browser toolbar showing and hiding doesn't leave a gap under the map (the map is `100dvh`), and the bottom sheet clears the home indicator (`env(safe-area-inset-bottom)`).
- Hard mode's text box and the Medium filter: the on-screen keyboard may cover part of the sheet; check the answer box is still reachable and the highlighted country still visible.
- Rotate the device mid-game: the layout switches between sheet and side panel, and the camera re-frames after the next question.
- Tap targets: microstate rings (Vatican City, San Marino, Monaco) are hittable with a thumb; the 44 px buttons are comfortable.
- iOS Safari and Android Chrome: `touch-action`, `dvh` and `matchMedia('(pointer: coarse)')` behave as in the Chromium emulation.

## Acceptance checklist
- [x] Pinch zooms about the midpoint, one finger pans, a tap answers, a gesture never answers (unit + spec)
- [x] No hover colour on touch; mouse behaviour unchanged (spec + existing specs)
- [x] Touch buttons are ≥ 44 px and microstates are tappable (spec)
- [x] Portrait phone, landscape phone and tablet layouts: panels inside the viewport, usable in all six modes (spec + screenshots)
- [x] The camera frames the target in the uncovered map area, beside or above the panel (unit + spec)
- [x] Start card, Stats, pause and end screens scroll inside small screens (spec)
- [x] Every existing spec passes unchanged on the desktop project; no `waitForTimeout` (the shared `playRound` helper was hardened)
- [x] `node --test` and `npm run e2e` pass
- [x] A manual device checklist is in these notes
