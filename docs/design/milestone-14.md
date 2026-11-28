# Milestone 14: Timed rounds and touch support

**Status: 📝 Planned (stub: shape to be decided before building; may be split into two milestones).**

## Goal
Two independent features, grouped because both change how a game is played:
- **Timed rounds:** an optional per-country countdown (for example 30 s). Running out reveals the country as missed.
- **Touch support:** pinch, drag and tap on the map through `js/map/input-touch.js`, using the Pointer Events the input layer was built around.

## Scope notes (from "Later")
- Timed rounds: a settings option beside Tries and Timer, saved with the game; the countdown pauses with the game and in the pause menu; it interacts with the whole-game timer, bests (is a timed game its own best key?), saves and review rounds.
- Touch: pinch zoom, one-finger drag, tap to answer, no hover assumptions, larger tap targets for microstates; the start card, panels and Stats panel need a pass on small screens. Playwright can emulate touch for specs.

## Questions to settle before the brief
- Countdown lengths and whether the setting is Off by default; what it does in the Name modes (typing in Hard).
- Whether timed games share bests with untimed ones.
- Touch targets: phones as well as tablets, and portrait layout for the side panels.
- Whether to split into M14 (timed rounds) and M15 (touch).
