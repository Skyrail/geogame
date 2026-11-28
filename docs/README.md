# Geography Browser Game: project docs

A copy of the project's design docs, kept in the repo so they can be read outside claude.ai. The claude.ai Project holds the originals; last synced on 2026-11-28 (after M15 and the post-M15 tidy-up).

- `project.md`: project description, instructions and working preferences.
- `design/first-steps.md`: overall design, constraints, milestone table, per-milestone changes and summaries, file layout, and the "Later" list. **Start here.**
- `design/milestone-N.md`: the build brief for each milestone (1–16), annotated as built.
- `design/milestone-N-notes.md`: as-built notes (deviations, commits, ticked checklists, testing notes) for milestones 2 and 7–15.

## Milestone status
| # | Milestone | Status |
|---|---|---|
| 1 | Map data + Equal Earth rendering | Done |
| 2 | Pan/zoom, wrap, hit-testing, distance | Done |
| 3 | Find the country loop | Done |
| 4 | Timer, saves, pause menu, end panel | Done |
| 5 | Game settings | Done |
| 6 | Regional games | Done |
| 7 | Name the country (three levels) | Done |
| 8 | Flags (Name the flag, Pick the flag) | Done |
| 9 | Playwright browser tests | Done |
| 10 | Review round | Done |
| 11 | Personal bests, history, practice | Done |
| 12 | Capitals (Name the capital, Find the capital) | Done |
| 13 | Export / import | Done |
| 14 | Timed rounds | Done |
| 15 | Touch support | Done |
| 16 | Packaging and hosting (dist/, release zip, GitHub Pages) | Planned |

All milestone briefs and the table in `design/first-steps.md` now agree on status. Tests now: 387 unit (`node --test`; 389 at M15, two dropped with dead code in the post-M15 tidy-up) and 184 Playwright specs (`npm run e2e`, both projects).