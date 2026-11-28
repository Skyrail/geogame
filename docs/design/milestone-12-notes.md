# Milestone 12: as-built notes

Companion to `design/milestone-12.md` (the brief; treat this milestone as ✅ Done). Deviations are also summarised under "M12 changes" in `design/first-steps.md`.

## Commits
1. `bd5d132` Capital data. 2. `49cb14b` `js/capitals.js`. 3. `5300646` Settings and the 2 × 3 start card. 4. `44f568b` Name the capital logic. 5. `c104f28` The map dot. 6. `dbf7b94` Find the capital. 7. `5dc66f0` Name the capital. 8. `3430cbd` Docs.

## Results
- `node --test`: **313** passing. `npm run e2e`: **97** specs passing (79 at M11, plus `capital-find.spec.mjs`, `capital-name.spec.mjs` and additions to `start-card.spec.mjs`). No `waitForTimeout`.

## Capital rulings (as built in `tools/capital-overrides.mjs`)
- **Several legitimate capitals** (primary, also): Bolivia La Paz (Sucre); South Africa Pretoria (Cape Town, Bloemfontein); Netherlands Amsterdam (The Hague); Sri Lanka Sri Jayawardenepura Kotte (Colombo); Benin Porto-Novo (Cotonou); Côte d'Ivoire Yamoussoukro (Abidjan); Tanzania Dodoma (Dar es Salaam); Eswatini Mbabane (Lobamba); Malaysia Kuala Lumpur (Putrajaya).
- **Contested, the app takes no side and either is accepted:** Israel Jerusalem (Tel Aviv); Palestine Ramallah (East Jerusalem, Jerusalem); Western Sahara Laayoune (El Aaiún). `Jerusalem` is the one name two countries share, and is correct for both.
- **Same-name capitals:** Kuwait City (Kuwait); Luxembourg (Luxembourg City); Djibouti (Djibouti City); Vatican City (Vatican); San Marino (City of San Marino); Andorra la Vella (Andorra); Singapore and Monaco unchanged. Note Luxembourg's primary is `Luxembourg` with `Luxembourg City` as the also name (the brief listed it the other way round; both are accepted).
- **Natural Earth gaps and naming fixes:** Nauru Yaren; South Sudan Juba; Denmark Copenhagen; Kazakhstan Astana; Palau Ngerulmud; Colombia Bogotá; USA Washington, D.C.

## Deviations and findings
- **The dot after a correct answer** stays until the next answer replaces it (or the end screen), because in every mode a correct answer moves straight to the next question, so "gone when the next country comes up" would have meant it never showed. After a reveal it stays until Next, as briefed.
- **Name the capital's panel is wide** (440 px, like Pick the flag; since M15 a narrow screen docks every game panel as a bottom sheet instead): capitals such as Copenhagen broke across lines in the 300 px two-column Easy grid.
- **Start card:** six tiles needed shorter blurbs (one line each, at most 34 characters, unit-tested), a tighter card (22 px top and bottom), smaller tile padding and a wider option-label column (so "Country names on map" doesn't wrap) to fit 1280 × 720 with Options open for every mode.
- **Hard, a name two countries share:** it is correct when the target is one of them (Jerusalem); otherwise it is taken as a wrong guess at the first of them not yet tried, rather than asking "Which one?" (which is a country-name idea). This is `guessCapital` in `name-country.js`; the `isCapitalAnswer` helper from step 2 went unused and was removed later (`4454e91`), along with `capitalAnswers`.
- **Wrong result already carried the guessed country's id** (`round.miss` returns `id`), so no change was needed there; `formatWrongCapital` and `formatAnswer`'s `capitalOf` / `flagName` options carry the wording.
- **`CAPITAL_ALT_NAMES` stays empty:** the data's `also` lists cover the common alternatives, and the matcher also forgives typos, accents and a leading "The".
- **Messages:** Find the capital says `✓ Kenya` / `It's Kenya` (the country), Name the capital says `✓ Nairobi` / `It's Nairobi` with the country's flag; unknown Hard text says "Not a capital I know".
- **End screen:** all three lists (missed, shaky, not reached) show `Country · Capital` in the capital modes; clicking an entry shows its dot (red for a missed country, green otherwise).
- **Stats panel:** `nameOf(id, mode)` now takes the mode, so Most missed shows capital names for both capital modes. (`main.js` now passes its `answerName`, which also names the country or capital in the "You've tried" message and the end-screen lists.)
- **`__geogame.target()`** adds `capital` only in the capital modes (via `getCapital`), and `choices()` names are capitals in Name the capital.
- **Intermediate commits:** between steps 3 and 7 the new tiles could be selected but not played (as the brief's "not wired" step says); step 7 completes it.

## Acceptance checklist
- [x] `data/capitals.json` covers all 198 countries, rule-based checks passing (unit)
- [x] Hard accepts primary, `also`, alt spellings and one-typo spellings; Medium's filter matches `also` (unit + spec)
- [x] Six tiles in a 2 × 3 grid; fits 1280 × 720 with Options open (spec)
- [x] Name the capital: all levels play; a wrong capital flashes the other country with the right message (unit + spec)
- [x] Find the capital plays like Find, with a capital prompt (spec)
- [x] The dot shows only after the answer, right place and colour, clears (unit + spec; see the first deviation)
- [x] Flags beside answers follow the setting in both capital modes (unit + spec)
- [x] Country names on map: both capital modes, default On, Off leaves the map blank; the other modes unchanged (unit + spec)
- [x] Save and Continue, review, practice and stats work for both modes (unit + spec)
- [x] End screen lists `Country · Capital`; clicking flies to the country and shows its dot (spec)
- [x] The older modes behave as before (their specs are unchanged apart from the six-tile list)
- [x] `node --test` and `npm run e2e` pass; no `waitForTimeout`
- [x] Start card and capital panels look right at 1280 × 720 (screenshots of both games)
