# Milestone 15: Touch support

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-14.md` + `design/milestone-14-notes.md` for what existed before (M14 is ✅ Done).

**Status: ✅ Done** (as-built notes: `design/milestone-15-notes.md`). Questions were settled with Aled (below).

## Goal
Make the game playable on a touch screen, phones and tablets, in both orientations: pinch to zoom, one-finger drag to pan, tap to answer, and a layout that works on narrow and short screens. Desktop behaviour at 1280 × 720 does not change.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site; Chromium-only specs (touch emulation).
- Pure gesture maths stays pure (`js/map/gesture.js`, no DOM); the DOM wiring is `js/map/input-touch.js`, beside `input-mouse.js` (Pointer Events throughout).
- No new `localStorage` keys, no save or settings changes. Every existing spec passes unchanged on the desktop project.
- One numbered step = one commit, with its specs and unit tests (M10 workflow; no `waitForTimeout`).

## Decisions (settled)
| Topic | Decision |
|---|---|
| Devices | Tablets **and** phones, **portrait and landscape**. Layout works down to about 360 px wide. |
| Layout switch | **Narrow** = viewport width ≤ 700 px (phones in portrait, small windows): panels become **bottom sheets**. Wider screens (tablets, landscape phones, desktop) keep today's layout (top-centre card in Find modes, right-docked panel in the others, right-docked end panel), with a compact pass for short screens (height ≤ 500 px). |
| Bottom sheet | The game panel, the end panel and (when open) nothing else sits docked to the bottom, full width, rounded top corners, at most half the screen high (as built, the end panel a little more: 58 %) and scrolling inside. The zoom / pause buttons sit just above the sheet. Cards (start card, Stats, pause) become full-width and scroll inside when taller than the screen. |
| Camera | The camera frames the target (and the end-screen picks, and a reveal) in the part of the map **not covered by the panel**: beside the panel on wide screens (as now), above the sheet on narrow ones. |
| Gestures | One-finger drag pans; two fingers pinch (zoom about the midpoint, and pan with it); a tap answers. **No** double-tap or two-finger-tap gestures. A drag or pinch never ends in an answer (the click that follows is suppressed). The zoom buttons and keys stay. |
| Touch targets | `+`, `−`, reset and pause become 44 px on touch screens (`pointer: coarse`); microstate rings get a bigger radius on coarse pointers so a finger can hit them; buttons use `touch-action: manipulation` (no double-tap zoom, no 300 ms delay). |
| Hover | Touch never shows the hover colour (it would stick after a tap). |
| Keyboard | Left to the browser (Hard mode's text box and Medium's filter scroll into view as the browser decides). |
| Page behaviour | The map fills the dynamic viewport (`100dvh`); no pull-to-refresh or rubber-banding (`overscroll-behavior: none`). |
| Specs | A second Playwright project, `touch`, runs `e2e/touch-*.spec.mjs` with a phone profile (`hasTouch`, `isMobile`); `touch-*` specs are ignored by the desktop project. Taps use `page.touchscreen.tap`; drag and pinch use raw touch events through the DevTools protocol. |
| Manual check | Real-device behaviour (the on-screen keyboard, browser chrome, momentum) can't be run here; the notes list what to check by hand. |

## Deliverables
```
js/map/gesture.js          // NEW, pure: pinchView (zoom about the midpoint and pan, from two finger positions), isDrag (the tap threshold, TOUCH_SLOP 8 px), MIN_PINCH_PX
js/map/input-touch.js      // NEW: initTouchInput: one-finger pan, pinch, click suppression, touch-only
js/map/click-suppressor.js // (later refactor) clickSuppressor: arm(ms) / disarm(), shared by input-mouse.js and input-touch.js
js/map/input-mouse.js      // CHANGED: drag and hover are for mouse and pen only
js/map/render.js           // CHANGED: microstate radius for coarse pointers (microRadiusPx: 16 px instead of 10)
js/layout.js               // NEW: NARROW_QUERY / isNarrow() (700 px, widened as built: see the notes), coverInset, sheetHeight, watchSheet (--sheet-h)
js/map/viewport.js         // CHANGED: fitClear (frame a box clear of a right or bottom inset)
js/main.js                 // CHANGED: touch input, camera insets (right or bottom), --sheet-h
css/main.css               // CHANGED: sheets, compact short screens, 44 px buttons, dvh
playwright.config.mjs      // CHANGED: the touch project (Pixel 7 profile)
tests/gesture.test.mjs, tests/layout.test.mjs, tests/microstates.test.mjs (+)
e2e/touch-gestures.spec.mjs, e2e/touch-targets.spec.mjs, e2e/touch-layout.spec.mjs
README.md
```

## Steps
1. **Gestures.** `gesture.js` (pure) and `input-touch.js`; mouse module limited to mouse and pen. Unit tests for `pinchView` (spreading fingers zooms in by the distance ratio, midpoint stays fixed, moving both fingers pans, one finger fixed, tiny/zero distance is a no-op) and the tap threshold (`isDrag`). Spec (touch project): a one-finger drag pans the map and answers nothing; a pinch out zooms in and pinch in zooms out; a tap on the target country answers; a tap after a drag is a fresh tap; no hover colour after a tap.
2. **Touch targets and page behaviour.** 44 px buttons, microstate radius, `touch-action`, `dvh`, no overscroll. Unit test for the microstate radius rule; spec: the buttons are at least 44 × 44, a tap on a microstate (Vatican City) answers, with the phone profile (`e2e/touch-targets.spec.mjs`).
3. **Narrow layout.** Bottom sheets, full-width cards, compact short screens, camera insets, `--sheet-h`. Unit tests for `layout.js` and the inset maths; specs at 390 × 844 portrait, 844 × 390 landscape and 768 × 1024 tablet: every mode's panel is on screen and inside the viewport, the buttons sit above the sheet, the start card (Options open) scrolls inside the screen, the target is visible in the free map area, the end panel fits, the Stats panel scrolls. Screenshots for a look.
4. **Docs.** README (Touch), `first-steps.md` (M15 row to Done, M15 changes, file layout, remove touch from "Later"), `design/milestone-15-notes.md` with the manual device checklist.

## Acceptance checklist
- [x] Pinch zooms about the midpoint, one finger pans, a tap answers, a gesture never answers (unit + spec)
- [x] No hover colour on touch; mouse behaviour unchanged (spec + existing specs)
- [x] Touch buttons are ≥ 44 px and microstates are tappable (spec)
- [x] Portrait phone, landscape phone and tablet layouts: panels inside the viewport, usable in all six modes (spec + look)
- [x] The camera frames the target in the uncovered map area, beside or above the panel (unit + spec)
- [x] Start card, Stats, pause and end screens scroll inside small screens (spec)
- [x] Every existing spec passes unchanged on the desktop project; no `waitForTimeout`
- [x] `node --test` and `npm run e2e` pass
- [x] A manual device checklist is in the notes

## Known quirks (accepted)
- The on-screen keyboard is the browser's business: it may cover part of the sheet in Hard mode.
- Specs emulate touch in Chromium; they don't reproduce a real device's momentum, browser toolbar or multi-touch quirks.
- The game is not re-laid out live while a gesture is in progress; rotating the device re-applies the layout on resize.

## Out of scope (later)
Double-tap and two-finger-tap zoom, long-press, haptics, a PWA manifest or offline cache, a dedicated tablet layout beyond the width switch, a "rotate your device" prompt.
