// Shared helpers for the Playwright specs. Specs never import game modules: they read the answer through window.__geogame (?debug only).
import { test as base, expect } from '@playwright/test';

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
  await page.goto(`/?seed=${seed}&debug`);
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#map .countries [data-id]').first()).toBeAttached();
}

async function openOptions(page) {
  const open = await page.locator('#start-options').evaluate((d) => d.open);
  if (!open) await page.locator('#opt-summary').click();
}

const optionRow = (page, legend) => page.locator('#opt-groups fieldset', { has: page.getByText(legend, { exact: true }) });
async function pickOption(page, legend, text) {
  await optionRow(page, legend).locator('label').filter({ hasText: new RegExp(`^${text}$`) }).click();
}

// Sets the start card: mode ('find' | 'name' | 'flag-name' | 'flag-pick'), level ('easy' | 'medium' | 'hard'), region (id such as 'europe'),
// count (null = all, 50, 20, 10), tries (1–5), timer (bool), showFlags (bool), showNames (bool, flag modes only). Only the keys you pass are changed.
export async function chooseSettings(page, { mode, level, region, count, tries, timer, showFlags, showNames } = {}) {
  if (mode) await page.locator('#start-modes label.tile', { has: page.locator(`#opt-mode-${mode}`) }).click();
  await openOptions(page);
  if (level) await pickOption(page, 'Difficulty', level[0].toUpperCase() + level.slice(1));
  if (region !== undefined) await page.locator('#opt-region').selectOption(region ?? '');
  if (count !== undefined) await pickOption(page, 'Countries', count === null ? 'All' : String(count));
  if (tries !== undefined) await pickOption(page, 'Tries', String(tries));
  if (timer !== undefined) await pickOption(page, 'Timer', timer ? 'On' : 'Off');
  if (showFlags !== undefined) await pickOption(page, 'Flags beside answers', showFlags ? 'On' : 'Off');
  if (showNames !== undefined) await pickOption(page, 'Country names on map', showNames ? 'On' : 'Off');
}

// Presses Play, or New game when a save exists.
export async function play(page) {
  await page.locator('#start-play:visible, #start-new:visible').click();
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

// id → name, from the game's own data file.
export async function countryNames(page) {
  return page.evaluate(async () => {
    const { countries } = await (await fetch('data/countries.json')).json();
    return Object.fromEntries(countries.map((c) => [c.id, c.name]));
  });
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
    for (const el of els) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) continue;
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const pts = [];
      for (let i = 0; i <= 80; i++) for (let j = 0; j <= 80; j++) pts.push([r.left + (r.width * i) / 80, r.top + (r.height * j) / 80]);
      pts.sort((a, b) => Math.hypot(a[0] - cx, a[1] - cy) - Math.hypot(b[0] - cx, b[1] - cy));
      for (const [x, y] of pts) {
        if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) continue;
        if (document.elementFromPoint(x, y)?.closest('.countries [data-id], .microstates [data-id]')?.dataset.id === cid) return [x, y];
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
  if (mode === 'find' || mode === 'flag-name') return clickCountry(page, t.id);
  if (mode === 'flag-pick') return page.locator(`#gp-flags button[data-id="${t.id}"]`).click();
  if (level === 'easy') return page.locator(`#gp-easy button[data-id="${t.id}"]`).click();
  if (level === 'medium') return page.locator(`#gp-list li[data-id="${t.id}"]`).click();
  await page.locator('#gp-text').fill(t.name);
  await page.locator('#gp-text').press('Enter');
}

// Writes a save the way the game does (so Continue picks it up), then reloads. `game` is a round's toJSON shape.
export async function injectSave(page, { settings, game, seed = 42, elapsedMs = 0 }) {
  await page.evaluate(([key, value]) => localStorage.setItem(key, JSON.stringify(value)), [
    SAVE_KEY, { v: 1, savedAt: new Date().toISOString(), seed, settings, elapsedMs, game },
  ]);
  await page.goto(`/?seed=${seed}&debug`);
  await page.waitForFunction(() => window.__geogame);
}

export const freshRound = (order) => ({ order, index: 0, misses: 0, phase: 'asking', log: [], tried: [], choices: [] });
