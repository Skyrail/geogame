// Shared helpers for the Playwright specs. Specs never import game modules: they read the answer through window.__geogame (?debug only).
import { test as base, expect } from '@playwright/test';
import { decodeMap } from '../js/map/data.js';

export { expect };

// Every test fails if the page throws or logs a console error.
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/favicon/.test(m.location().url)) errors.push(`console.error: ${m.text()}`);
    });
    await use(page);
    expect(errors, 'console errors').toEqual([]);
  },
});

export const DEFAULT_GAME = { region: 'europe', count: 10, tries: 3, timer: false };
export const SAVE_KEY = 'geogame.v1.game';

// Loads /?seed=…&debug and waits for the map, the start card and the debug hook.
export async function openGame(page, { seed = 42 } = {}) {
  await page.goto(`./?seed=${seed}&debug`);
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#map .countries [data-id]').first()).toBeAttached();
}

// Which topic each mode is in (the topic overlay's tiles).
export const TOPIC_OF = { find: 'countries', name: 'countries', 'flag-name': 'flags', 'flag-pick': 'flags', 'flag-match': 'flags', 'capital-find': 'capitals', 'capital-name': 'capitals' };

// Opens the setup dock for a topic (a tile click) unless it is already up. With no topic: the Countries tile.
const TOPIC_LABELS = { countries: 'Countries', flags: 'Flags', capitals: 'Capitals' };
export async function openSetup(page, topic = 'countries') {
  // The dock is up for another topic: go back to the topics first.
  if (await page.locator('#setup-dock').isVisible() && (await page.locator('#setup-title').textContent()) !== TOPIC_LABELS[topic]) await page.locator('#setup-back').click();
  if (await page.locator('#start-overlay').isVisible()) await page.locator(`.topic-tile[data-topic="${topic}"]`).click();
  await expect(page.locator('#setup-dock')).toBeVisible();
}

// Opens a settings row's menu above the dock ('region' | 'count' | 'maxTries' | 'level' | 'order' | 'clock' | 'help'); a no-op if it is already open.
export async function openRow(page, key) {
  const btn = page.locator(`#setup-rows [data-row="${key}"]`);
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click();
  await expect(page.locator('#setup-menu')).toBeVisible();
}

// The option fieldset with this legend, in the open menu. Open its row first (rowOf says which).
export const optionRow = (page, legend) => page.locator('#setup-menu fieldset', { has: page.getByText(legend, { exact: true }) });
export const ROW_OF = { Difficulty: 'level', Countries: 'count', Tries: 'maxTries', Timer: 'clock', 'Time per country': 'clock', 'Flags beside answers': 'help', 'Country names on map': 'help', 'Flag hint': 'help', Order: 'order' };
// Opens the legend's row and returns its fieldset.
export async function showOption(page, legend) {
  await openRow(page, ROW_OF[legend]);
  return optionRow(page, legend);
}
async function pickOption(page, legend, text) {
  await (await showOption(page, legend)).locator('label').filter({ hasText: new RegExp(`^${text}$`) }).click();
}

// Sets the setup dock (opening it from the topic overlay first): mode ('find' | 'name' | 'flag-name' | 'flag-pick' | …), level ('easy' | 'medium' | 'hard'),
// region (id such as 'europe'), count (null = all, 50, 20, 10), tries (1–5), timer (bool), countdown (0 = Off, 10, 20, 30, 60), showFlags (bool),
// showNames (bool, flag modes only), flagHint (bool, Find only), anyOrder (bool, Name the country only: "You pick"). Only the keys you pass are changed.
export async function chooseSettings(page, { mode, level, region, count, tries, timer, countdown, showFlags, showNames, flagHint, anyOrder } = {}) {
  if (mode || !(await page.locator('#setup-dock').isVisible())) await openSetup(page, mode ? TOPIC_OF[mode] : 'countries');
  if (mode) await page.locator('#setup-modes label.mode-opt', { has: page.locator(`#opt-mode-${mode}`) }).click();
  if (level) await pickOption(page, 'Difficulty', level[0].toUpperCase() + level.slice(1));
  if (region !== undefined) { await openRow(page, 'region'); await page.locator('#opt-region').selectOption(region ?? ''); }
  if (count !== undefined) await pickOption(page, 'Countries', count === null ? 'All' : String(count));
  if (tries !== undefined) await pickOption(page, 'Tries', String(tries));
  if (timer !== undefined) await pickOption(page, 'Timer', timer ? 'On' : 'Off');
  if (countdown !== undefined) await pickOption(page, 'Time per country', countdown ? `${countdown} s` : 'Off');
  if (showFlags !== undefined) await pickOption(page, 'Flags beside answers', showFlags ? 'On' : 'Off');
  if (showNames !== undefined) await pickOption(page, 'Country names on map', showNames ? 'On' : 'Off');
  if (flagHint !== undefined) await pickOption(page, 'Flag hint', flagHint ? 'On' : 'Off'); // Find the country only
  if (anyOrder !== undefined) await pickOption(page, 'Order', anyOrder ? 'You pick' : 'Game picks'); // Name the country only
  if (await page.locator('#setup-menu').isVisible()) await page.keyboard.press('Escape'); // close the open menu
}

// Back from the dock to the topics (‹ Topics), where Continue and New game are.
export async function backToTopics(page) {
  if (await page.locator('#setup-dock').isVisible()) await page.locator('#setup-back').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
}

// Presses Play in the dock (the dock replaces a saved game, like New game did).
export async function play(page) {
  if (!(await page.locator('#setup-dock').isVisible())) await openSetup(page);
  await page.locator('#start-play').click();
  await expect(page.locator('#game-panel')).toBeVisible();
}

// openGame + chooseSettings + play, with a short Europe game by default.
export async function startGame(page, settings = {}, { seed = 42 } = {}) {
  await openGame(page, { seed });
  await chooseSettings(page, { ...DEFAULT_GAME, ...settings });
  await play(page);
}

export const target = (page) => page.evaluate(() => window.__geogame.target());
export const choices = (page) => page.evaluate(() => window.__geogame.choices());
export const settingsLine = (page) => page.evaluate(() => window.__geogame.settings());

// The game's own country list. Resolved like the game does, next to js/ (a build keeps it in dist/<version>/data/).
export async function loadCountries(page) {
  const raw = await page.evaluate(async () => {
    const main = document.querySelector('script[type="module"][src$="js/main.js"]').src;
    return (await fetch(new URL('../data/countries.json', main))).json();
  });
  return decodeMap(raw).countries; // decoded here, in Node, with the game's own decoder
}

// id → name, from the game's own data file.
export async function countryNames(page) {
  return Object.fromEntries((await loadCountries(page)).map((c) => [c.id, c.name]));
}

// The country's elements on the map (every wrap copy share a data-id); `.first()` is the middle copy.
export const countryEl = (page, id) => page.locator(`#map .countries [data-id="${id}"]`).first();
export const microEl = (page, id) => page.locator(`#map .microstates [data-id="${id}"]`).first();

// Finds a point on screen where the browser says `id` is on top (so a real click lands on it), nearest the centre of its box.
// Returns [x, y] in viewport pixels. Looks at the middle wrap copy first, then the others, then the microstate ring.
async function findPoint(page, id) {
  return page.evaluate((cid) => {
    const svg = document.getElementById('map');
    const els = [...svg.querySelectorAll(`.countries [data-id="${cid}"], .microstates [data-id="${cid}"]`)];
    // Prefer a point well inside the country: it and its four neighbours `m` px away must all be the country (not on its edge, where a
    // stroke counts for the browser but not for the game's own hit test). Small countries fall back to a smaller margin.
    for (const m of [3, 1, 0]) {
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) continue;
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const pts = [];
        for (let i = 0; i <= 80; i++) for (let j = 0; j <= 80; j++) pts.push([r.left + (r.width * i) / 80, r.top + (r.height * j) / 80]);
        pts.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
        const is = (px, py) => document.elementFromPoint(px, py)?.closest('.countries [data-id], .microstates [data-id]')?.dataset.id === cid;
        for (const [x, y] of pts) {
          if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
          if (is(x, y) && (!m || (is(x - m, y) && is(x + m, y) && is(x, y - m) && is(x, y + m)))) return [x, y];
        }
      }
    }
    return null;
  }, id);
}

// Clicks a country like a player: the point is found from the page's own geometry, never hard-coded.
export async function clickCountry(page, id) {
  const pt = await findPoint(page, id);
  if (!pt) throw new Error(`clickCountry: no clickable point for ${id} (off screen, covered, or greyed out)`);
  await page.mouse.click(pt[0], pt[1]);
}

// Clicks the middle of a country's box even when it is greyed out (those have pointer-events: none, so the click lands on the map under it).
export async function clickCountryBox(page, id) {
  const box = await countryEl(page, id).boundingBox();
  if (!box) throw new Error(`clickCountryBox: ${id} has no box`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

// Clicks open sea: a point inside the map where the browser finds the map itself (no country, no panel).
export async function clickOcean(page) {
  const pt = await page.evaluate(() => {
    for (let y = 120; y < innerHeight - 40; y += 40) {
      for (let x = 40; x < innerWidth - 40; x += 40) {
        if (document.elementFromPoint(x, y)?.id === 'map') return [x, y];
      }
    }
    return null;
  });
  if (!pt) throw new Error('clickOcean: no open sea on screen');
  await page.mouse.click(pt[0], pt[1]);
}

// A real European country id that isn't `id` (and isn't one of `not`), for a deliberate wrong click or guess.
const EUROPEAN = ['DEU', 'FRA', 'ITA', 'ESP', 'POL', 'ROU', 'GRC', 'PRT', 'AUT', 'SWE', 'NOR', 'UKR'];
export const wrongNeighbour = (id, not = []) => EUROPEAN.find((c) => c !== id && !not.includes(c));

// Answers the current question correctly, whatever the mode and level.
export async function answerCorrectly(page, { mode, level }) {
  const t = await target(page);
  if (mode === 'find' || mode === 'flag-name' || mode === 'capital-find') return clickCountry(page, t.id);
  if (mode === 'flag-pick') return page.locator(`#gp-flags button[data-id="${t.id}"]`).click();
  if (level === 'easy') return page.locator(`#gp-easy button[data-id="${t.id}"]`).click();
  if (level === 'medium') return page.locator(`#gp-list li[data-id="${t.id}"]`).click();
  await page.locator('#gp-text').fill(mode === 'capital-name' ? t.capital : t.name);
  await page.locator('#gp-text').press('Enter');
}

// Writes a save the way the game does (so Continue picks it up), then reloads. `game` is a round's toJSON shape.
export async function injectSave(page, { settings, game, seed = 42, elapsedMs = 0 }) {
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [
    SAVE_KEY, { v: 1, savedAt: new Date().toISOString(), seed, settings, elapsedMs, game },
  ]);
  await page.goto(`./?seed=${seed}&debug`);
  await page.waitForFunction(() => window.__geogame);
}

export const freshRound = (order) => ({ order, index: 0, misses: 0, phase: 'asking', log: [], tried: [], choices: [] });

const EUROPEAN_IDS = ['DEU', 'FRA', 'ITA', 'ESP', 'POL', 'ROU', 'GRC', 'PRT', 'AUT', 'SWE', 'NOR', 'UKR'];

// One wrong answer, whatever the mode. `seen` = ids to avoid clicking on the map (answered countries ignore clicks).
export async function answerWrongly(page, { mode }, t, seen) {
  if (mode === 'find' || mode === 'flag-name' || mode === 'capital-find') {
    // The camera may be zoomed on a revealed country, so take the first European country that can actually be clicked.
    for (const id of EUROPEAN_IDS.filter((c) => c !== t.id && !seen.includes(c))) {
      try { return await clickCountry(page, id); } catch { /* off screen: try the next */ }
    }
    throw new Error('no clickable wrong country');
  }
  const wrong = (await choices(page)).find((c) => c.id !== t.id);
  await page.locator(`#gp-easy button[data-id="${wrong.id}"], #gp-flags button[data-id="${wrong.id}"]`).click();
}

// Plays the questions of the current game. `plan(i, target)` → 'ok' | 'miss' (skipped) | 'shaky' (a wrong try, then right).
// Returns the ids asked, missed and shaky. Ends when the end panel is up.
export async function playRound(page, opts, count, plan = () => 'ok') {
  const out = { asked: [], missed: [], shaky: [] };
  for (let i = 0; i < count; i++) {
    const t = await target(page);
    const action = plan(i, t);
    out.asked.push(t.id);
    if (action === 'miss') {
      out.missed.push(t.id);
      await page.getByRole('button', { name: 'Skip' }).click();
      await page.getByRole('button', { name: 'Next →' }).click();
    } else {
      if (action === 'shaky') {
        out.shaky.push(t.id);
        await answerWrongly(page, opts, t, out.asked);
      }
      // After a skip the camera is still flying back, so a country may not be clickable for a moment; and a click can land before the
      // page is ready for it, so check that it counted (the next country is up, or the game is over) and try again if not.
      await expect(async () => {
        if ((await target(page))?.id === t.id) await answerCorrectly(page, opts);
        const now = await target(page);
        expect(now === null || now.id !== t.id, `${t.id} was not answered`).toBe(true);
      }).toPass();
    }
  }
  await expect(page.locator('#end-panel')).toBeVisible();
  return out;
}


// Seeds the stats key before the page loads (call before openGame / goto). `stats` is the stored shape (see js/stats.js).
export async function injectStats(page, stats) {
  await page.addInitScript((value) => {
    if (!localStorage.getItem('geogame.v1.stats')) localStorage.setItem('geogame.v1.stats', JSON.stringify(value));
  }, { v: 1, bests: {}, history: [], countries: {}, ...stats });
}

// --- Touch (the `touch` project) ---
// Raw touch events through the DevTools protocol: `page.touchscreen` only taps. Points are { x, y } in CSS pixels.
export async function touchSession(page) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
  return {
    start: (...points) => send('touchStart', points),
    move: (...points) => send('touchMove', points),
    end: () => send('touchEnd', []),
    // One-finger drag in a few steps.
    async drag(from, to, steps = 6) {
      await send('touchStart', [from]);
      for (let i = 1; i <= steps; i++) await send('touchMove', [{ x: from.x + ((to.x - from.x) * i) / steps, y: from.y + ((to.y - from.y) * i) / steps }]);
      await send('touchEnd', []);
    },
    // Two fingers moving between two pairs of points.
    async pinch([a0, b0], [a1, b1], steps = 6) {
      await send('touchStart', [a0, b0]);
      for (let i = 1; i <= steps; i++) {
        const t = i / steps, lerp = (p, q) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });
        await send('touchMove', [lerp(a0, a1), lerp(b0, b1)]);
      }
      await send('touchEnd', []);
    },
  };
}

// The map's current view box as numbers [x, y, w, h].
export const viewBox = async (page) => (await page.locator('#map').getAttribute('viewBox')).split(' ').map(Number);

// The middle of a country's on-screen point (see findPoint), for a tap.
export async function countryPoint(page, id) {
  const pt = await findPoint(page, id);
  if (!pt) throw new Error(`countryPoint: no tappable point for ${id}`);
  return { x: pt[0], y: pt[1] };
}

// Name the country in any order: the ids of the game's own countries (the rest of the region is greyed out), (viewBox is above),
// and the selected country (null when nothing is selected).
export const gameIds = (page) => page.evaluate(() => [...document.querySelectorAll('#map .world:first-of-type .countries [data-id]:not([data-outside])')].map((e) => e.dataset.id));
export const selectCountry = (page, id) => page.evaluate((cid) => window.__geogame.select(cid), id);

// Explore (M22): opens the Explore dock from Pick a topic, and reads its state through the debug hook.
export async function openExplore(page) {
  await page.locator('.topic-tile[data-topic="explore"]').click();
  await expect(page.locator('#explore-top')).toBeVisible();
}
export const exploreState = (page) => page.evaluate(() => window.__geogame.explore());
export const exploreSelect = (page, id) => page.evaluate((cid) => window.__geogame.exploreSelect(cid), id);
// Opens Explore's options menu (the button among the map buttons) unless it is already open.
export async function openExploreMenu(page) {
  if (!(await page.locator('#explore-menu').isVisible())) await page.locator('#explore-btn').click();
  await expect(page.locator('#explore-menu')).toBeVisible();
}
// Sets an Explore option: 'region' (an id or '' for World), or 'names' / 'capitals' (bool). Leaves the menu closed.
export async function setExplore(page, key, value) {
  await openExploreMenu(page);
  if (key === 'region') await page.locator('#explore-region').selectOption(value);
  else await page.locator('#explore-menu fieldset', { hasText: key === 'names' ? 'Country names' : 'Capital dots' }).locator('label').filter({ hasText: new RegExp(`^${value ? 'On' : 'Off'}$`) }).click();
  await page.keyboard.press('Escape'); // closes the menu
  await expect(page.locator('#explore-menu')).toBeHidden();
}
