# Playing Geography Game

How the game plays: modes, settings and features. Linked from the main README.

## Overview

Pick a topic (**Countries**, **Flags** or **Capitals**), choose a way to play and its settings in the dock that slides up (the region you pick is previewed on the map), then press **Play**. See **Modes** below. A saved game shows as a strip under the topic tiles with **Continue** and **New game**.

The moon / sun button at the top right switches between a light and a dark theme (it starts by following your device; **Match device** in the Stats panel goes back to that).

In **Find the country**, click each country as its name appears. With the default 3 tries per country, after the 2nd miss a subregion
hint appears (on the last try, never with 1 try), and after the last miss (or **Skip**) the country turns red (and stays red) and the camera flies to it; press **Next** or Enter to
continue. The status line shows `found / total · missed · time`. The timer only runs while you're answering: it pauses
while a revealed country waits for Next, when the tab is hidden or the window loses focus, and while you're choosing a topic or setting up.

**Pause** (the ❚❚ button at the top left, beside the name of the game you're playing, or Esc) stops the timer and opens a menu: **Resume**, **Save**
(save and carry on), **Save and exit** (back to the start screen, where Continue picks the game up), **Exit** (two
clicks: quits without keeping the game) and **End game and see results** (two clicks: the remaining countries count as
missed, stay uncoloured and are listed as not reached).

When the game ends, a panel on the right shows your time, found / total with a percentage, first-try finds and the
missed (and not reached) countries, plus (when each country had more than one try) the ones you only found after a wrong try. Click a name to fly the map there and outline it. **Play again** goes back to the start screen.

## Modes

- **Find the country** (default): the game names a country and you click it. A wrong click flashes the country you clicked red and says how far it was from the right one.
- **Name the country**: the map highlights a country (filled yellow, thick blue outline, camera flying to it with its neighbours; map clicks do nothing) and you name it, at one of three **Difficulty** levels:
  - **Easy**: four buttons (keys **1–4**), the answer plus 3 of its 6 nearest countries in the region.
  - **Medium**: a filter box above a list of **all** countries, so the list doesn't give the region away. Typing narrows it (accents and case ignored; alternative names count, so `ivory` finds Côte d'Ivoire); Up/Down and Enter, or a click, pick.
  - **Hard**: type the name and press Enter or **Guess**. Case, accents, punctuation, `&`/`and`, `St`/`Saint` and a leading "The" are ignored, and alternative names work. Small typos are accepted when only one country is the closest match (none for names under 5 letters, 1 for 5–9, 2 for 10+); an exact name always wins, so `Niger` is never read as `Nigeria`. Text that matches no country says "Not a country I know" and `Congo` or `Korea` asks "Which one?"; neither costs a try, and the text stays so you can fix it. Guessing the same wrong country twice costs nothing.

  A wrong guess at any level costs a try, flashes the guessed country red and says `That's Mali, 1,240 km away` (or `a neighbour`). On the last try (never with 1 try) a hint shows the first letter. Region, Countries, Tries and Timer work in both modes.

  **You pick (any order).** With **Order: You pick** in the setup dock, the game doesn't choose: nothing is highlighted at the start and the dock says `Click a country to name it`. Click or tap any country still to do and it gets the yellow fill and blue outline (the camera doesn't move); name it at the chosen level. Clicking another country switches for free, and each country keeps its own tries and wrong guesses. A correct answer turns it green and clears the selection; running out of tries turns it red at once (no Next); **Skip** gives up the selected country and is off while nothing is selected. Clicks on finished or greyed countries and on the sea do nothing. With a count below the region's size only the chosen countries are clickable and the rest are greyed out. The choices **narrow as you go**: Medium's list holds only the countries still to do; Easy offers the answer plus up to 3 of its 6 nearest countries still to do (the last country has one button, and a country's buttons are kept when you return to it, minus any done since); Hard is unchanged except that typing a country you've already named says `Already named` and costs nothing. There is no countdown (the Time per country row is hidden); the Timer works as usual. Any-order games have **their own bests** (best key ends in `|ao`) and the settings line ends `· any order`. Saves, Continue, review, practice and Stats work as in the other games; the end screen lists countries in the order you resolved them. Name the country only (not Name the capital yet).

- **Name the flag**: the panel shows a flag (true proportions) and the map is overlaid with country names. Click the country that has that flag, as in Find (tries, km-out message with the clicked country's flag, subregion hint, Skip and the reveal all work the same). Labels keep a constant size, and where they'd overlap the bigger country's name wins, so zoom in to see more of them. The map isn't highlighted or reframed. No difficulty levels.
- **Pick the flag**: the map highlights a country (like Name the country) and you pick its flag, in a wider panel. **Easy**: four flags (keys **1–4**), the answer plus 3 of its 6 nearest countries in the region. **Medium**: four flags, the answer plus up to 3 lookalikes (Romania/Chad, Indonesia/Monaco/Poland, the Nordic crosses, …) topped up with random countries. **Hard**: 8 flags in a 4×2 grid (keys **1–8**), with up to 4 lookalikes. A wrong pick dims and crosses out that flag and says which country it belongs to.

- **Name the capital**: the map highlights a country (like Name the country) and you give its **capital**, at the same three levels. **Easy**: four capital buttons (keys **1–4**) in a wider panel, the answer plus capitals of 3 of the 6 nearest countries in the region. **Medium**: a filter over a list of **all 198 capitals**. **Hard**: type it: case, accents, punctuation and typos are forgiven as in Name the country, and every accepted name works (`The Hague` for the Netherlands, `Cape Town` for South Africa). A wrong capital costs a try, flashes the country it belongs to and says `That's Lima, the capital of Peru, 1,240 km away`; the last-try hint is the capital's first letter.
- **Match the flags**: a tray of up to 8 flags (6 on a phone) from the game's shuffled countries, refilled as you go. **Drag** a flag onto its country, or **tap or click** a flag to select it and then the country (both work with a mouse and with touch; the arrow keys and Enter select from the keyboard, Esc cancels a drag). A correct drop turns the country green and removes the flag. A wrong drop on a clickable country costs *that flag* a try and says how far out it was; each flag has its own tries, and the subregion hint shows on its last try. Drops on the sea, off the map, outside the region or on a finished country are free. A flag that runs out of tries is revealed in red (the camera doesn't move) and counts as missed. **Skip** gives up the selected flag (or the first). Options: Region, Countries, Tries, Timer and Country names on map (On by default: a flag-recognition game; Off is the real geography test). No difficulty, no Flags beside answers and no countdown. Review, practice, bests and Stats work as in the other modes.
- **Find the capital**: the panel names a capital (`Capital: Nairobi`) and you click its country, as in Find (tries, km-out message with the clicked country's flag, subregion hint, Skip). A reveal says `It's Kenya`.

In both capital modes the **capital's dot** appears on the map once the question is answered: green after a correct answer (until the next answer replaces it), red after a reveal (until Next). It is never shown before the answer. The end screen lists missed and shaky countries as `Kenya · Nairobi`, and clicking one flies there and shows its dot.

A game keeps its mode (and level) for life: **Continue** resumes the saved mode whatever tile is selected, and the tiles only apply to **New game**.

## Explore

The fourth tile on Pick a topic, **Explore**, is a no-pressure way to browse the map: no questions, tries, timer, countdown or score, and nothing goes into stats, bests, history or your saved game (which stays as it was; Continue is still on Pick a topic). It opens straight onto the map with country names on and nothing covering it: a **‹ Topics** chip at the top left and an **options button** (sliders icon) among the map buttons on the right. The button opens a small menu with **Region** (the same choices as in a game: the rest of the map is greyed out and can't be clicked, and the camera frames the region), **Country names** (On by default) and **Capital dots** (Off by default; a dot for every capital in the region). The bottom pane only appears while a country's card is open. Click or tap a country (or its capital's dot) to open its **card**: the flag, the name, **Also called** (when it has other names), the **Capital** (its dot shows on the map while the card is open), the **Region** (`Western Africa · Africa`) and **Nearby**: up to 4 nearest countries in the region, as buttons that fly to that country and open its card. The camera doesn't move when you select. Click another country to swap the card; the sea or **×** closes it. **Esc** closes the options menu, then the card, then goes back. **Play {region}** (such as `Play Western Africa`) sets your game Region to that country's region and goes to Pick a topic, so you choose the topic and way to play as usual. Explore's own options are remembered (and exported and imported with your settings) apart from the game's Region. A reload while exploring opens Pick a topic.

## Review round

If anything was missed or found only after a wrong try, the end screen offers **Review N countries**. A review is a short game of just those countries, with the ended game's mode, difficulty, tries, timer, flags and region (the count option is ignored, and your remembered options are untouched). Easy choices still come from the whole region, so even a one-country review has four options. If you miss or stumble again, the end screen offers **Review again**; a clean review says "None. All cleared!". Reviews never set a best, are saved and continued like a game (the saved-game strip says "review"), and **Play again** leaves the review set behind.

## Settings

The setup dock lists the settings as rows showing their current value (`Region  Europe ›`); a row opens a small menu above the dock (Esc or a click outside closes it). Rows appear only where they apply. **Clock** holds the Timer and Time per country; **Help** holds Flags beside answers, Country names on map and Flag hint; **Order** (Name the country only) is Game picks or You pick. The choices:

- **Difficulty** (Name the country, Pick the flag and Name the capital, with a line under it describing the choice): Easy, Medium (default) or Hard.
- **Flags beside answers** (Find, Name the country and the capital modes): On (default) or Off. On shows the flag of a guessed or revealed country beside the message (and in the end screen's missed list), after the answer, never before. It is always on in the flag modes, where the flag is the question or the answer.
- **Flag hint** (Find the country only): Off (default) or On. On shows the target's flag beside its name from the start, as a hint. Hinted games have their own bests (the best key ends in `|fh`) and the settings line adds `flag hint`.
- **Country names on map** (the flag modes, Match the flags and the capital modes): On (default) or Off. On labels the countries on the map; Off leaves the map blank, so you rely on knowing where things are. In Pick the flag and Name the capital the highlighted country's own name is then visible (Pick the flag gives no first-letter hint, since the country is already named); in Find the capital, On makes the question a matching exercise and Off is the real geography test.
- **Region**: World (default), one of 5 continents or one of 17 regions, each shown with its country count (e.g. `Western Africa (16)`). Countries outside the region are greyed out and can't be clicked (no try is used), their microstate rings are hidden, and the camera frames the region at the start and after each answer. You can still pan and zoom anywhere, and the reset button goes to the whole world. The subregion hint is hidden when every country in the region shares one subregion (Caribbean, Western Asia), because it would be the same for all of them.
- **Countries**: All, or a short game of 50, 20 or 10 random countries (`?seed` + the same region and count gives the same countries in the same order). In a region the count is capped at the region's size, so 50 in a small region means all of it.
- **Tries**: 1 to 5 per country (default 3).
- **Timer**: on or off. Off hides the time everywhere (status line, pause menu, saved-game line, end screen); it is still counted and saved quietly.
- **Order** (Name the country only, with a line under it): **Game picks** (default) or **You pick** (see Name the country, above).
- **Time per country**: Off (default), 10, 20, 30 or 60 seconds, in every mode except Match the flags and Name the country in any order, independent of the Timer. A countdown starts when a country is asked and runs for the whole country: wrong answers don't reset it, and it stops when the country is answered, revealed or skipped. It freezes exactly when the timer does (pause menu, other overlays, a hidden or unfocused tab). The panel shows a shrinking bar and the seconds left, red for the last 5 s (stepping once a second if your system prefers reduced motion); screen readers are told at 10 s and 5 s. At zero the country is **revealed as missed**, as after the last wrong try, with `Time's up! It's Kenya`; typed or half-typed answers are ignored, and Next starts a fresh countdown. A time-out is an ordinary missed country, so reviews, practice and stats need no special handling; a review copies the game's countdown. The settings line adds `· 20 s per country` when on, and **timed games have their own bests** (the best key gets a `t20` segment; untimed bests are unchanged).

The last choices are remembered in `localStorage` (key `geogame.v1.prefs`) and shown again on the next visit. A game keeps the
settings it started with, so changing Options never affects a game in progress or a saved one; they apply to the next
**Play** / **New game**. The end screen shows the settings under its heading, e.g. `Name the country (medium) · Western Africa: 10 of 16 countries · 3 tries · timer on` (Find games start `Find the country · `).

## Map: projection and centre

From the globe button beside the zoom buttons (the only place for it, in setup and while you play) you can change how the world is drawn:

- **Map**: Winkel Tripel (balanced, the default) or Mercator (true shapes; north of 85° and most of Antarctica are cut off). Equal Earth was offered until the terrain background work; a saved choice of it falls back to Winkel Tripel.
- **Centre on**: Greenwich (the default) or **Pacific** (centred on 150°E, so Japan, Australia, New Zealand and the islands sit in the middle instead of at the edge). Any centre has to cut the map somewhere, so only these two are offered: Greenwich's seam runs through Chukotka and Fiji (drawn whole, and continuous as you pan), and the Pacific seam runs through the Atlantic and Greenland, which isn't one of the 198 countries, so no playable country is split. The reset button (or `0`) returns to the centre.

Opening the globe popover pauses the timer, like the pause menu, and a change applies at once with all your progress kept. These are remembered with your other options (and exported with them), but they never change scoring: they are not in a game's save, its best or the settings line. `?projection=mercator&centre=pacific` overrides them for one page load without saving. `?debug` shows the choice, and `window.__geogame.view()` returns `{ projection, centre }`.

## Bests, stats and practice

- **Personal bests** are kept per set of options (mode, difficulty where it has one, region, count, tries; the timer isn't part of it). Only a finished normal game can set one: more found, then more first-try finds, then a faster time. The end screen shows a **New best!** badge, or the standing **Best** row when you didn't beat it; reviews, practice and games ended early show neither. The setup dock shows `Best: 47 / 49 · 41 first try · 12:03` (or `No best yet for these options`) for the options currently selected.
- **Stats** (a button on the topic overlay, always there) opens a panel with your bests, your last 20 games (badges: Best, Review, Practice, Ended early) and a **Most missed** list per mode with flags. **Reset stats** takes two clicks and clears only the stats; a saved game and your options stay.
- **Practise your weakest N** (setup dock, and **Practise these N** on the end panel, when the selected mode and region have countries you missed or only found after a wrong try) plays up to 10 of them, worst first by `(missed + ½ × shaky) / seen`, with the dock's options. It is saved and continued like a game, never sets a best, and offers a Review afterwards. The per-country record is kept per mode, and reviews and practice count towards it.
- Stats live in their own `localStorage` key, `geogame.v1.stats` (bad or unrecognised data starts fresh), written when a game ends. `?debug` adds a **Clear stats** button.

## Your data: export and import

The Stats panel's **Your data** section moves your data between browsers, or backs it up. Nothing leaves your browser: a download is a file made locally and an import reads a file you choose.

- **Export everything** downloads `geogame-2026-11-28.json` (your local date): the saved game, your remembered options and your stats. **Export saved game** downloads `geogame-game-2026-11-28.json` with only the saved game (disabled when there is none). Both read what is in `localStorage` now, which a game in progress updates on every answer. Parts that don't exist are left out.
- **Import…** reads a `.json` file (up to 2 MB), checks it, and shows a summary card: what it holds (`Stats: 12 games, 5 bests`, `Saved game: Name the capital (medium), 12 of 50`, `Settings`), when it was exported, and anything **left out** and why (`saved game (unknown mode "capital-xyz")`). Cancel changes nothing.
  - A file that isn't JSON, isn't a Geogame export, is from a different version, is too big or holds nothing usable is refused with a plain message.
  - Each part is checked on its own: a bad one is dropped and listed, and the rest still import. A saved game is only accepted if **Continue could restore it** (the same code, run as a dry run), so a damaged or stale game can never be applied. Stats are all or nothing.
  - **Settings** replace your remembered options. **Stats**: if this browser has none, they are imported; if it has some you choose **Merge** (each best keeps the better one, a tie keeps yours; history is the union without duplicates, newest 20; per-country counts are added, so merging the same file twice double-counts those) or **Replace** (two clicks). A **saved game** is imported if there is none here; if there is one, the card names both and asks: **Replace saved game** (two clicks) or **Keep my saved game**.
  - Parts are applied whole or not at all, and if the browser refuses a write nothing changes (`Couldn't save that: the browser refused to store it`). The topic overlay and dock (Continue, Best line, Practise, options, theme) update without a reload.
- The file is `{ "app": "geogame", "v": 1, "kind": "everything" | "game", "exportedAt", "game"?, "prefs"?, "stats"? }`. `game` is the saved game as stored (its own `v`), `prefs` is `{ "settings", "map"?, "theme"?, "explore"? }` (Explore's options, only when not the defaults), `stats` is the stats object (its own `v`). The game, options and stats keys and versions in `localStorage` are unchanged.

## Controls

Mouse wheel / trackpad pinch or the `+` / `−` buttons to zoom (1×–40×), drag to pan, `⟲` or `0` to reset.
Keys: `+`/`=`, `-`, `0`, arrow keys (they are ignored while you type in the Name the country text boxes). Esc pauses. The map wraps endlessly east–west.

## Touch screens

The game works on phones and tablets, in both orientations.

- **Gestures:** one finger drags the map, two fingers pinch to zoom (about the midpoint, panning with it), a tap answers. A drag or a pinch never ends in an answer. The `+` / `−` / `⟲` and pause buttons stay, enlarged to 44 px, and microstate rings are bigger so a finger can hit them. Touch never shows the hover colour.
- **Layout:** on a phone, or a tablet held upright, the game and end panels are **bottom sheets** (at most half or just over half the screen, scrolling inside) with the zoom buttons just above them, and the start, Stats and pause cards fill the width and scroll inside. The camera frames the highlighted country, a reveal, an end-screen pick and the region in the part of the map the sheet leaves free. On a wider screen (a tablet held sideways, a phone in landscape, a desktop) panels dock at the side as before; on a short screen the padding is tighter and the zoom buttons move to the left edge. The `?debug` box is hidden on touch and small screens.
- The on-screen keyboard (Hard mode, the Medium filter) is left to the browser. There are no double-tap or two-finger-tap gestures.
