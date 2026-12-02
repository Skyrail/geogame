import { test, expect, openGame } from './helpers.mjs';

const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const bg = (page) => page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor); // the page's colour is html's (the body is transparent, so the terrain canvas shows)

test('auto follows the emulated colour scheme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await openGame(page);
  expect(await theme(page)).toBe('dark');
  const dark = await bg(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect.poll(() => theme(page)).toBe('light'); // follows live
  expect(await bg(page)).not.toBe(dark);
});

test('the toggle switches light and dark, persists across a reload, and is stored in the prefs', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openGame(page);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  expect(await theme(page)).toBe('dark');
  await expect(page.getByRole('button', { name: 'Switch to light theme' })).toBeVisible();
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  expect(await theme(page)).toBe('dark');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('geogame.v1.prefs')).theme);
  expect(stored).toBe('dark');
  await page.getByRole('button', { name: 'Switch to light theme' }).click();
  expect(await theme(page)).toBe('light');
});

test('an unpainted page already has its theme (the inline script runs before the stylesheet)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, theme: 'dark' })));
  await page.goto('./?debug');
  expect(await theme(page)).toBe('dark');
});

test('?theme= wins for the session and is not saved', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('./?debug&theme=dark');
  await page.waitForFunction(() => window.__geogame);
  expect(await theme(page)).toBe('dark');
  expect(await page.evaluate(() => localStorage.getItem('geogame.v1.prefs'))).toBeNull();
});

test('Match device in the stats panel goes back to auto', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await openGame(page);
  await page.getByRole('button', { name: 'Switch to dark theme' }).click();
  await page.locator('#start-stats').click();
  await page.getByRole('button', { name: 'Match device' }).click();
  expect(await theme(page)).toBe('light');
  expect(await page.evaluate(() => 'theme' in JSON.parse(localStorage.getItem('geogame.v1.prefs')))).toBe(false);
});

test('Space Grotesk and Inter load from the site, and nothing goes to another host', async ({ page, baseURL }) => {
  const hosts = new Set();
  page.on('request', (r) => { if (!r.url().startsWith('data:') && !r.url().startsWith('blob:')) hosts.add(new URL(r.url()).host); });
  await openGame(page);
  await page.evaluate(() => Promise.all([document.fonts.load('700 16px "Space Grotesk"'), document.fonts.load('400 16px Inter')]));
  expect(await page.evaluate(() => document.fonts.check('700 16px "Space Grotesk"') && document.fonts.check('400 16px Inter'))).toBe(true);
  const loaded = await page.evaluate(() => [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/"/g, '')));
  expect(loaded).toEqual(expect.arrayContaining(['Space Grotesk', 'Inter']));
  expect([...hosts]).toEqual([new URL(baseURL).host]);
});
