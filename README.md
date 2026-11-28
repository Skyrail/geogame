# Geography Game

A browser game for learning the countries of the world. Vanilla JS, CSS and HTML; no dependencies; runs as a static site.

## Run

ES modules and `fetch` don't work over `file://`, so serve the folder with the bundled Node server (built-ins only):

```
node tools/serve.mjs        # or: node tools/serve.mjs 3000
```

Then open http://localhost:8000/. Any other static server works too.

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
