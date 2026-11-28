# Milestone 15: Touch support

**Status: 📝 Planned (stub: split out of M14; shape to be decided before building).**

## Goal
Make the game playable on a touch screen: pinch to zoom, one-finger drag to pan, tap to answer, through `js/map/input-touch.js` beside `input-mouse.js` (the input layer already uses Pointer Events).

## Scope notes
- No hover assumptions (hover is already never used to give answers away); larger tap targets for microstates; no accidental taps after a pan or pinch (the mouse module's click suppression is the model).
- The start card, game panels (Name, Pick the flag, capitals), end panel, pause menu and Stats panel need a layout pass for narrow and short screens.
- Playwright can emulate touch (`hasTouch`, `page.touchscreen.tap`); pinch needs raw touch events through the DevTools protocol.

## Questions to settle before the brief
- Phones as well as tablets, and whether portrait is supported or the game asks for landscape.
- Panel layout on small screens (docked bottom sheet, full-width card, collapsible).
- Whether the on-screen keyboard (Hard mode, Medium filter) needs its own handling, e.g. keeping the map target visible above it.
- Extra gestures: double-tap to zoom, two-finger tap to zoom out, long-press (none, probably).
- Zoom buttons and keys on touch: keep, hide or enlarge.
- How much of this the Chromium-only specs can cover, and what is left as a manual device check.
