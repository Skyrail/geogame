# Milestone 12: Capitals

Build brief for an LLM coding agent. Read `design/first-steps.md` for the overall design, and `design/milestone-11.md` + `design/milestone-11-notes.md` for what existed before (M11 is ✅ Done).

**Status: ✅ Done** (as-built notes: `design/milestone-12-notes.md`).

## Goal
Two new game modes for learning capital cities, on the same start card, rounds, saves, reviews, practice and stats as the other four:
- **Name the capital** (country → capital): a country is highlighted, the player gives its capital. Easy / Medium / Hard like Name the country.
- **Find the capital** (capital → country): a capital is named, the player clicks its country on the map. Played like Find the country.

The map shows the capital as a **dot after the answer**, never before.

## Starting point (end of M11, `5698abd`)
- Modes: `js/modes/round.js` (shared core, `reviewIds`, `only`), `find-country.js`, `name-country.js` (`level`, `all`, `nearestFn`; `choices`, `tried`, `pick`, `guessText`), `flag-pick.js`. `main.js` has `MODES = { find, name, 'flag-name', 'flag-pick' }` built with `gameMode(create, restore, opts)`; `findMode` also drives Name the flag.
- `js/settings.js`: `MODE_OPTIONS`, `MODE_LABELS`, `LEVEL_MODES = ['name', 'flag-pick']`, `FLAG_MODES`, `LEVEL_DESCRIPTIONS`, `describeSettings`. `game-panel.js`: `INTRO`, `MODE_BLURBS`, `settingsRows(mode)`, `modeUi(mode, level)`, `formatAnswer`, `formatWrongGuess`.
- `js/names.js`: `ALT_NAMES`, `AMBIGUOUS`, `normaliseName`, `matchCountry(text, countries, table)`, `filterCountries(text, countries, table)` (both take a list of `{ id, name }` and an alt-name table).
- Map data: `data/countries.json` (Natural Earth 1:50m, built by `tools/build-map.mjs` from `tools/source/ne_50m_admin_0_countries.geojson`, which is git-ignored). Ids are Natural Earth `ADM0_A3`-style (`PSX`, `SDS`, `KOS`, `SAH`).
- Stats, bests, review and practice are keyed by `mode` and work for any mode; `kind` is `'game' | 'review' | 'practice'`.
- Tests at the end of M11: 285 unit, 79 Playwright specs. After steps 1–2: 297 unit, 79 specs.

## Hard rules
- Vanilla JS/CSS/HTML; no new npm packages; static site, desktop first, Chromium for specs. Nothing fetched from third parties at runtime (the capital data is vendored).
- **No new save version.** `settings.mode` records the mode; saves without the new modes are unchanged.
- Modes stay pure (no DOM). Capital knowledge lives in `js/capitals.js` and `data/capitals.json`, not inside the mode files.
- One numbered step = one commit, with its specs and unit tests.
- Browser checks follow the M10 workflow: specs ship with the feature; the built-in browser is only for a quick look at new visuals.

## Decisions
| Topic | Decision |
|---|---|
| Modes | `settings.mode` gains `'capital-name'` (**Name the capital**, "Name the capital of the highlighted country") and `'capital-find'` (**Find the capital**, "Find the country whose capital is named"). Old saves and prefs are unaffected (unknown mode → `'find'`). |
| Start card | The tiles become **six, in a 2 × 3 grid** (Find, Name, Name the flag, Pick the flag, Name the capital, Find the capital). Must still fit 1280 × 720 with Options open; shorten the blurbs if not. Options rows: Difficulty for Name the capital (not Find the capital); **Flags beside answers** for both capital modes (like Find and Name); **Country names on map** for both capital modes too, as in the flag modes. |
| Name the capital: map | Same as Name the country: the country is filled with `--target`, outlined, microstate ring bold, camera frames it with its neighbours, map clicks ignored. The capital's dot appears only once the answer is given (correct or revealed) and goes when the next country comes up. |
| Country names on map | The existing `showNames` setting (default On, saved with prefs and each game), now also offered in both capital modes. While a capital game is live and the option is On, the country-name labels are drawn exactly as in the flag modes (constant size, the bigger country wins an overlap, countries outside a regional game's region unlabelled); Off leaves the map blank. In **Name the capital** the highlighted country's own name is then visible, which is fine because the question is its capital. In **Find the capital** it makes the question a match of capital to labelled country; Off is the real geography test. A `LABEL_MODES` list in `settings.js` (the flag modes plus the capital modes) replaces the `FLAG_MODES` check that turns the overlay on. Not part of the settings line, as now. |
| Name the capital: levels | **Easy:** 4 buttons (keys 1–4), the capital plus 3 capitals of the 6 nearest countries in the region's pool. **Medium:** a filter box over a list of **all 198 capitals**, alphabetical, alt names match. **Hard:** typed, with the M7 rules (case, accents, punctuation, `&`/`and`, `St`/`Saint`, a leading "The" ignored; typo tolerance 0 / 1 / 2 edits for under 5 / 5–9 / 10+ letters, one clear winner). Unknown text costs no try and stays in the box; a repeated wrong answer is free. |
| Name the capital: wrong answer | Costs a try. A wrong capital belongs to another country, which **flashes red**: `That's Lima, the capital of Peru, 1,240 km away` (or `a neighbour`), distance border to border between the two countries, plus the flag of that country when flags are on. The hint on the last try is `Starts with N` (the capital's first letter). |
| Find the capital | Played like Find: the panel shows the capital's name (label `Capital:`), the player clicks the country. Tries, `X km out` with the clicked country's flag, subregion hint on the last try (hidden where the region's countries share one subregion), Skip, reveal and Next as in Find. No levels. Correct: green and `✓ Kenya`; reveal: red and `It's Kenya` (flags per the setting); then the dot. |
| Accepted answers | Each country has one **primary** capital (shown in Easy, Medium, the reveal and the missed list) and optional **also** names: other capitals it legitimately has (Bolivia: Sucre or La Paz) and fuller or shorter forms (Kuwait / Kuwait City). Hard accepts primary, `also` and alt spellings; Medium's list shows primaries but its filter also matches `also` and alt names. Typing any accepted name counts as correct and the message names the primary. |
| Same-name capitals | Singapore, Monaco, Vatican City, Luxembourg, Kuwait, Djibouti, San Marino and the like **stay in**, so counts and regions are unchanged. The answer is the capital's name (`Kuwait City`; `Kuwait` is accepted). |
| Dot | A circle at the capital's lon/lat in all three world copies, constant on-screen size, green when correct and red when revealed or missed. Drawn above the country but under the labels. Not a click target. Shown by `setCapitalMarker(svg, lonLat, state)`; `null` clears it. |
| Data | `data/capitals.json`: `{ version, source, capitals: { [countryId]: { name, lonLat: [lon, lat], also: [names] } } }`, generated by `tools/build-capitals.mjs` from Natural Earth populated places, plus a hand-edited `tools/capital-overrides.mjs` for the disputed and multiple-capital cases. Committed (about 20 KB). Natural Earth is public domain; `data/` notes it as the source. |
| Alt spellings | `CAPITAL_ALT_NAMES` in `js/capitals.js` (country id → names), like `ALT_NAMES`: Peking, Kiev, Ndjamena, Washington D.C., Naypyidaw / Nay Pyi Taw, Prishtina and so on. Rule-based tests, so it can be tweaked freely. |
| Settings line | `Name the capital (medium) · Europe: all 49 countries · 3 tries · timer on`; `Find the capital · …`. Review and practice prefixes work as for the other modes. |
| Saves | Name the capital saves like Name (`tried`, and Easy's `choices` as ids); Find the capital saves like Find. Continue resumes the saved mode. |
| Stats | Per-mode records, bests, review and practice work as is. Best key level is `-` for Find the capital and the level for Name the capital (it follows `LEVEL_MODES`). The Stats panel's Most missed mode select lists all six modes and shows capital names for the capital modes. |
| End screen | The missed and shaky lists show `Kenya · Nairobi` in the capital modes (flag first when flags are on). Clicking an entry flies to the country and shows its dot. |
| Debug | `__geogame.target()` returns `{ id, name }` plus `capital` (the primary name) in the capital modes; `choices()` returns `{ id, name }` with `name` = the capital in Name the capital. |

## Capital rulings (decided)
Natural Earth tags one capital per country and gets several wrong for our purposes (it lists Cotonou for Benin, Dar es Salaam for Tanzania, Colombo for Sri Lanka), so `tools/capital-overrides.mjs` decides every case that isn't a plain single capital. Entries are `primary (also …)`: the primary is what Easy, Medium, the reveal and the missed list show; every name is accepted as an answer.
- **Several legitimate capitals:** Bolivia: La Paz (Sucre). South Africa: Pretoria (Cape Town, Bloemfontein). Netherlands: Amsterdam (The Hague). Sri Lanka: Sri Jayawardenepura Kotte (Colombo). Benin: Porto-Novo (Cotonou). Côte d'Ivoire: Yamoussoukro (Abidjan). Tanzania: Dodoma (Dar es Salaam). Eswatini: Mbabane (Lobamba). Malaysia: Kuala Lumpur (Putrajaya).
- **Contested: the app takes no side, and either capital is accepted** (decided by Aled): Israel: Jerusalem (Tel Aviv). Palestine: Ramallah (East Jerusalem, Jerusalem). Western Sahara: Laayoune (El Aaiún). Kosovo (Pristina), Taiwan (Taipei), Cyprus (Nicosia) and Georgia, Armenia and Azerbaijan (Tbilisi, Yerevan, Baku) have uncontested capitals and need no ruling.
- **City-states and same-name capitals:** Kuwait City (Kuwait), Luxembourg (Luxembourg City), Djibouti (Djibouti City), Vatican City (Vatican), San Marino (City of San Marino), Andorra la Vella (Andorra), Singapore, Monaco.
- **Natural Earth gaps and naming fixes:** Nauru: Yaren (not in the file). Palestine: Ramallah (filed under another class). South Sudan: Juba (the file says `SSD`, we say `SDS`). Denmark: Copenhagen (file: København). Kazakhstan: Astana (file: Nur-Sultan). Palau: Ngerulmud (file: Melekeok). Colombia: Bogotá. USA: Washington, D.C. Montenegro: Podgorica. Chile: Santiago.

## Deliverables
```
tools/build-capitals.mjs, tools/capital-overrides.mjs   // NEW: generate data/capitals.json (usage in the file header)
data/capitals.json                                      // NEW, committed
js/capitals.js              // NEW, pure: capitalName, capitalLonLat, CAPITAL_ALT_NAMES, capitalEntries (stand-ins for matching and filtering)
js/modes/name-country.js    // CHANGED: an answer-name option so one game serves countries and capitals (no behaviour change for Name)
js/settings.js              // CHANGED: modes, labels, levels, descriptions, LABEL_MODES
js/map/render.js            // CHANGED: setCapitalMarker
js/ui/game-panel.js         // CHANGED: six tiles, intro/blurbs/rows, capital prompt, capital wrong-answer message
js/ui/end-panel.js          // CHANGED: "Country · Capital" entries in the capital modes
js/ui/stats-panel.js        // CHANGED: six modes in Most missed, capital names there
js/main.js                  // CHANGED: MODES, loading capitals.json (loadJson), labels on via LABEL_MODES, dot after the answer, saves/Continue
js/debug.js                 // CHANGED: target().capital, choices() names
index.html, css/main.css, css/theme.css   // CHANGED: 2 × 3 tiles, capital dot colours
tests/capitals-data.test.mjs, tests/capitals.test.mjs   // NEW
tests/name-country.test.mjs, tests/settings.test.mjs, tests/game-panel.test.mjs, tests/end-panel.test.mjs, tests/stats-panel.test.mjs, tests/microstates.test.mjs   // CHANGED
e2e/capital-name.spec.mjs, e2e/capital-find.spec.mjs    // NEW; plus additions to start-card, review, save-continue and stats-panel specs
README.md
```

## Steps
1. ✅ **Capital data** (`bd5d132`). `tools/build-capitals.mjs` reads Natural Earth populated places (the `ne_10m_populated_places_simple` GeoJSON, saved into the git-ignored `tools/source/` like the countries file: put the download command in the script header), keeps the national capitals (`featurecla` starting `Admin-0 capital`), matches them to our 198 ids by `adm0_a3` (reporting any country with none or with several), applies `tools/capital-overrides.mjs` (which also supplies coordinates where the file has none), and writes `data/capitals.json`. If the shell can't download it, fetch it in the cloud container and commit the output. `tests/capitals-data.test.mjs` (rules, not lists): all 198 countries have a capital with a non-empty name and a valid lon/lat; no unknown ids; `also` names are unique and differ from the primary; **no two countries share a primary or `also` name**; each capital point lies inside its country or within 100 km of its border (`distanceToBorderKm`, so a wrong match fails; Western Sahara is allowed 200 km because its polygon is only the Sahrawi-administered strip and Laayoune lies in the part drawn as Morocco). `SHARED_NAMES` in `tools/capital-overrides.mjs` lists the one name two countries may share (`jerusalem`: Israel, Palestine); the data test and the matcher both allow exactly that.
2. ✅ **`js/capitals.js` (pure)** (`49cb14b`). As built: `capitalName(capitals, id)`, `capitalLonLat(capitals, id)`, `capitalAnswers(capitals, id)` (primary then `also`), `capitalEntries(capitals, countries)` → `[{ id, name, altNames }]` stand-ins (name = primary capital, `altNames` = `also`) that go straight through `matchCountry` / `filterCountries`, and `isCapitalAnswer(result, id)`, which counts a match **or an ambiguous result that includes the target** (so "Jerusalem" is correct for Israel and for Palestine). (`capitalAnswers` and `isCapitalAnswer` were later removed as unused, `4454e91`: Name the capital's Hard matches with `matchCountry` over the `capitalEntries` stand-ins inside `name-country.js`'s `guessCapital`, which applies the same Jerusalem rule.) `CAPITAL_ALT_NAMES` exists but is empty: add common older spellings there (Peking, Kiev, Ndjamena, Washington DC, Nay Pyi Taw, Prishtina) as part of the wiring steps, with a rule-based test that no alt name equals another country's capital or alt name. Pass the stand-ins and `CAPITAL_ALT_NAMES` as the table to `matchCountry`. Note the capitals table is loaded from `data/capitals.json` as `capitals` (the `capitals` object, not the file wrapper). `tests/capitals.test.mjs` covers names, accent/case/typo matching, either name form, Jerusalem and the Medium filter (now `capitalName`, `capitalLonLat` and `capitalEntries`).
3. **Settings and start card (not wired).** ✅ (`5300646`) Modes, labels, `LEVEL_MODES += 'capital-name'`, `LEVEL_DESCRIPTIONS['capital-name']` (`Pick from 4 nearby capitals` / `Pick from a list of all capitals` / `Type the capital, no suggestions`), intro and blurb text, `settingsRows` (flags row and Country names row for the capital modes), `LABEL_MODES`, six tiles in a 2 × 3 grid. Unit tests: normalising bad or missing modes, `describeSettings` for both, rows per mode (Country names row for the flag modes and both capital modes, not Find or Name), `LABEL_MODES`, a prefs round-trip with `showNames`, `bestKey` level handling. Spec: six tiles, arrow keys move across them, Difficulty row only for Name the capital, Country names row present for both capital modes, the card fits 1280 × 720 with Options open (Playwright `boundingBox` inside the viewport).
4. **Name the capital logic.** ✅ (`44f568b`) Give `name-country.js` an optional answer-name source (`answerOf(country)` plus the matching list and alt table; as built the `answer: { nameOf, list, table }` option), so the same game, Easy choices, tries, hint and saves serve capitals; the wrong-answer result also carries the guessed country's id. Name's behaviour and tests stay unchanged. Add the capital wrong-answer wording to `game-panel.js` and test it.
5. **Map dot.** ✅ (`c104f28`) `setCapitalMarker(svg, lonLat | null, state)` and the CSS colours (`--capital-correct`, `--capital-missed` in `theme.css`). Test on the stand-in SVG: three copies, cleared by `null`, state changes colour, the dot isn't a click target.
6. **Find the capital wiring.** ✅ (`dbf7b94`) `MODES['capital-find']` = Find's game over the same pool; the prompt shows the capital; after a correct click or a reveal, show the dot and the capital in the message; clear it on Next. Saves, Continue, review and practice work through the existing paths. Specs in `e2e/capital-find.spec.mjs` (Europe, 10 countries, 3 tries, timer off, `?seed=42&debug`): the prompt is the target's capital; a correct click turns the country green and shows the dot; a wrong click gives `km out` and no dot; out of tries reveals red with the dot; the dot is gone on the next question; country-name labels are on by default and gone when Country names on map is Off (assert as `flag-name.spec.mjs` does); Continue after a reload; a review of a missed country; the settings line.
7. **Name the capital wiring.** ✅ (`5dc66f0`) `MODES['capital-name']`, the panel's Easy / Medium / Hard controls showing capitals, the dot after the answer, the capital wrong-answer message and flash, end-screen entries, Most missed. Specs in `e2e/capital-name.spec.mjs`: Easy has 4 capital buttons, one correct, keys 1–4 work, the same seed gives the same choices; Medium filters and shows `Kuwait City` for `kuw`; Hard accepts the primary, an `also` name and a one-typo spelling, while `Atlantis` costs no try and a repeated wrong capital is free; a wrong capital flashes the other country and says whose capital it is; the dot appears only after the answer; the hint is `Starts with …` on the last try; labels follow the option (on by default, none when Off, the target's own label included); save and Continue mid-game; review and practice of this mode; the end screen's `Country · Capital` entries and the Stats panel's Most missed.
8. **Docs.** ✅ (`3430cbd`) README (Modes: both capital modes, Capitals data section: source, how to regenerate, the overrides file, alt spellings), `first-steps.md` (M12 row to Done, M12 changes, game summary, modes table, file layout, remove Capitals from "Later"), `design/milestone-12-notes.md` with the ruling for each contested capital.

## Acceptance checklist
- [x] `data/capitals.json` covers all 198 countries, with the rule-based checks passing (unit)
- [x] Hard accepts primary, `also`, alt spellings and one-typo spellings; Medium's filter matches `also` and alt names (unit + spec)
- [x] Six tiles in a 2 × 3 grid; fits 1280 × 720 with Options open (spec)
- [x] Name the capital: Easy, Medium and Hard play to the end; wrong capital flashes the other country with the right message (unit + spec)
- [x] Find the capital plays like Find, with a capital as the prompt (spec)
- [x] The dot shows only after the answer, in the right place and colour, and clears on the next question (unit + spec)
- [x] Flags beside answers follow the setting in both capital modes (unit + spec)
- [x] Country names on map appears for both capital modes, defaults On, draws the labels, and Off leaves the map blank; the other four modes are unchanged (unit + spec)
- [x] Save and Continue, review, practice and stats all work for both modes (unit + spec)
- [x] End screen lists `Country · Capital` for missed and shaky; clicking flies to the country and shows its dot (spec)
- [x] Name the country, Find and the flag modes behave exactly as before (existing specs unchanged)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [x] The start card and the capital panels look right at 1280 × 720 (look): checked by screenshot

## Known quirks (accepted)
- Capitals with several legitimate answers are a judgement call. Both forms are accepted in Hard, but Easy and Medium show only the primary.
- With Country names on map On (the default), Find the capital is a matching exercise, as Name the flag is; turn it Off to test where countries are. Name the capital shows the target's name on the map while asking for its capital.
- Same-name capitals (Singapore, Monaco, Vatican City) are easy questions, and Easy's choices for them can look odd (a country name among the capitals). Accepted.
- Capital dots use Natural Earth's 1:10m coordinates against 1:50m simplified outlines, so a coastal capital's dot can sit a pixel outside its country at high zoom.
- Natural Earth's capital for a few countries may differ from the one in `capital-overrides.mjs`; the overrides always win.
- Names follow the usual English forms (`Yamoussoukro`, `Kyiv`); alt spellings cover the common older ones.

## Out of scope (later)
Clicking the capital's dot instead of the country, other cities (largest city, regional capitals), a "capital shown on the map from the start" hint option, labelling capitals (not countries) on the map, flags-and-capitals mixed rounds, languages.
