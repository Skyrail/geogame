# Geography Game

A browser game for learning the countries of the world. Vanilla JS, CSS and HTML; no dependencies; runs as a static site.

## Run

ES modules and `fetch` don't work over `file://`, so serve the folder with the bundled Node server (built-ins only):

```
node tools/serve.mjs        # or: node tools/serve.mjs 3000
```

Then open http://localhost:8000/. Any other static server works too.

## Play

Press **Play**, then click each country as its name appears. You get 3 tries per country: after the 2nd miss a subregion
hint appears, and after the 3rd (or **Skip**) the country turns red (and stays red) and the camera flies to it; press **Next** or Enter to
continue. The status line shows `found / total · missed · time`. The timer only runs while you're answering: it pauses
while a revealed country waits for Next, when the tab is hidden or the window loses focus, and on the start card.

**Pause** (the ❚❚ button above the zoom controls, or Esc) stops the timer and opens a menu: **Resume**, **Save**
(save and carry on), **Save and exit** (back to the start screen, where Continue picks the game up), **Exit** (two
clicks: quits without keeping the game) and **End game and see results** (two clicks: the remaining countries count as
missed, stay uncoloured and are listed as not reached).

When the game ends, a panel on the right shows your time, found / total with a percentage, first-try finds and the
missed (and not reached) countries. Click a name to fly the map there and outline it. **Play again** goes back to the start screen.

### Saving

The game in progress is saved in `localStorage` (key `geogame.v1.game`) after every answer, when the tab is hidden or
closed, and every 10 s while the timer runs. After a reload the start card offers **Continue** (colours, current
country, tries, hint and time come back; the camera starts at the default view) or **New game**. A save that no
longer fits the country data is dropped quietly. Finishing or ending a game clears the save.

The save has a `settings` object, empty for now. Editing it by hand to `{ "maxTries": 5 }` continues with 5 tries per
country, and the `order` may be trimmed to a subset of countries (with a matching `log`) for a shorter game.

`/?seed=42` plays the countries in a fixed order (handy for testing). Combine with debug: `/?debug&seed=42`.

### Colour themes

All colours live as CSS variables in `css/theme.css`: edit the defaults there, or add a
`[data-theme="name"] { --ocean: …; }` block overriding any of them and open `/?theme=name`.

### Debug mode

Open `/?debug` for a small panel showing the hovered country, the last click (country · lon, lat), the zoom level and
the microstate count, the country currently being asked, the seed and the timer (running / paused, elapsed ms), with a
**Clear save** button. Pick a target country to see the distance from each click to its border (km, or `inside`).

### Controls

Mouse wheel / trackpad pinch or the `+` / `−` buttons to zoom (1×–40×), drag to pan, `⟲` or `0` to reset.
Keys: `+`/`=`, `-`, `0`, arrow keys. The map wraps endlessly east–west.

## Test

```
node --test
```

## Rebuild the map data

`data/countries.json` is committed, so this is only needed to change the data.

```
node tools/build-map.mjs tools/source/ne_50m_admin_0_countries.geojson
```

Download `ne_50m_admin_0_countries.geojson` from
[natural-earth-vector](https://github.com/nvkelso/natural-earth-vector/tree/master/geojson)
into `tools/source/` (git-ignored). The script keeps the 198 countries listed in `tools/country-list.mjs`,
merges Somaliland into Somalia and Northern Cyprus into Cyprus, simplifies the outlines and exits non-zero
if any of the 198 is missing.

## Data

Country outlines come from [Natural Earth](https://www.naturalearthdata.com/) 1:50m admin-0 countries
(public domain), natural-earth-vector `VERSION` 5.2.0-pre.
