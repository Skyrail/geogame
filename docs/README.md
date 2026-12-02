# Geography Browser Game: project docs

The project's design docs. **These files are the source of truth** (since 2026-11-29): read and edit them here, not in the claude.ai Project, and don't keep a second copy in sync.

- `gameplay.md`: how the game plays (modes, settings, bests, export/import, controls, touch).
- `development.md`: testing, building and deploying, debug mode, save format, regions, alt names, themes, flags, map and capitals data.
- `project.md`: project description, instructions and working preferences.
- `design/first-steps.md`: overall design, constraints, milestone table, per-milestone changes and summaries, file layout, and the "Later" list. **Start here.**
- `design/milestone-N.md`: the build brief for each milestone (1–19), annotated as built.
- `design/milestone-N-notes.md`: as-built notes (deviations, commits, ticked checklists, testing notes) for milestones 2 and 7–19.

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
| 16 | Packaging and hosting (dist/, release zip, GitHub Pages) | Done |
| 17 | More projections (Equal Earth, Mercator, Winkel Tripel) and a centre country | Done |
| 18 | Name and flag extras (guessed names on the map, more alt names, Match the flags, flag hint in Find) | Done |
| 19 | Detailed map data (Natural Earth 1:10m, compact format) | Done |
| 20 | GUI redesign | Done |
| 21 | Name the country in any order | Done |
| 22 | Explore | Done |
| 23 | Hosting on Cloudflare, terrain built in the cloud | Planned |

All milestone briefs and the table in `design/first-steps.md` now agree on status. Tests now: 410 unit (`node --test`) and 185 Playwright specs (`npm run e2e`, both projects; `npm run e2e:dist` runs the same specs against the build).