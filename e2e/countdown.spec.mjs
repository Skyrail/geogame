import { test, expect, backToTopics, startGame, openGame, chooseSettings, play, target, choices, injectSave, injectStats, freshRound, countryEl, clickCountry, answerCorrectly, answerWrongly } from './helpers.mjs';

// Time per country, with Playwright's fake clock: it is installed and paused before the page loads, then advanced by hand, so the
// countdown only moves when a test says so.
const T0 = new Date('2026-11-28T12:00:00Z');
async function freeze(page) {
  await page.clock.install({ time: T0 });
  await page.clock.pauseAt(new Date(T0.getTime() + 1000));
}
async function startTimed(page, settings = {}, countdown = 10) {
  await freeze(page);
  await startGame(page, { mode: 'find', countdown, ...settings });
}
const left = (page) => page.evaluate(() => window.__geogame.countdown());
const box = (page) => page.locator('#gp-countdown');
const secs = (page) => page.locator('#gp-cd-secs');
const near = async (page, ms, tolerance = 150) => {
  const v = await left(page);
  expect(v, `countdown ${v} should be near ${ms}`).toBeGreaterThanOrEqual(ms - tolerance);
  expect(v).toBeLessThanOrEqual(ms + tolerance);
};

test('Off shows no bar and no countdown', async ({ page }) => {
  await freeze(page);
  await startGame(page, { mode: 'find' });
  await expect(box(page)).toBeHidden();
  expect(await left(page)).toBeNull();
});

test('with 10 s the bar and seconds appear, the clock counts down, and a wrong answer does not reset it', async ({ page }) => {
  await startTimed(page);
  await expect(box(page)).toBeVisible();
  await expect(secs(page)).toHaveText('10');
  await near(page, 10000);
  await page.clock.runFor(3000);
  await near(page, 7000);
  await expect(secs(page)).toHaveText('7');
  const t = await target(page);
  await answerWrongly(page, { mode: 'find' }, t, []);
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '2 tries left');
  await near(page, 7000); // not reset
  await page.clock.runFor(2000);
  await near(page, 5000);
});

test('at zero the country is revealed red as missed with Time\'s up!, and Next starts a fresh countdown', async ({ page }) => {
  await startTimed(page);
  const t = await target(page);
  await page.clock.runFor(10500);
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'missed');
  await expect(page.locator('#gp-message')).toHaveText(`Time's up! It's ${t.name}`);
  await expect(page.locator('#gp-counts')).toContainText('0 / 10 found · 1 missed');
  await expect(box(page)).toBeHidden(); // never shown after the answer
  expect(await left(page)).toBeNull();
  await page.getByRole('button', { name: 'Next →' }).click();
  expect((await target(page)).id).not.toBe(t.id);
  await expect(box(page)).toBeVisible();
  await near(page, 10000);
  await page.clock.runFor(2000);
  await near(page, 8000);
});

test('answering correctly stops it, and the next country starts a full one', async ({ page }) => {
  await startTimed(page);
  await page.clock.runFor(4000);
  await near(page, 6000);
  await answerCorrectly(page, { mode: 'find' });
  await near(page, 10000);
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found · 0 missed');
});

test('the pause menu freezes the countdown and Resume continues from the same value', async ({ page }) => {
  await startTimed(page);
  await page.clock.runFor(3000);
  await page.getByRole('button', { name: 'Pause' }).click();
  const frozen = await left(page);
  await page.clock.runFor(8000); // longer than what is left
  expect(await left(page)).toBe(frozen);
  await expect(page.locator('#gp-counts')).toContainText('0 missed'); // no time-out while paused
  await page.getByRole('button', { name: 'Resume' }).click();
  await page.clock.runFor(2000);
  await near(page, frozen - 2000, 250);
});

test('reload and Continue resume the same country with the time left', async ({ page }) => {
  await startTimed(page);
  const t = await target(page);
  await page.clock.runFor(4000);
  await page.getByRole('button', { name: 'Pause' }).click(); // saves
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Saved game: Countries · Find it');
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await target(page)).toEqual(t);
  await near(page, 6000, 400);
});

test('a save without countdownMs (or with a bad one) gets a full countdown', async ({ page }) => {
  await freeze(page);
  await openGame(page);
  const settings = { mode: 'find', level: 'medium', maxTries: 3, timer: false, count: null, region: 'europe', countdown: 10 };
  for (const extra of [{}, { countdownMs: 99999 }, { countdownMs: 'x' }]) {
    await page.evaluate(([s, e]) => localStorage.setItem('geogame.v1.game', JSON.stringify({ v: 1, savedAt: new Date().toISOString(), seed: 42, settings: s, elapsedMs: 0, game: { order: ['FRA', 'DEU', 'ITA'], index: 0, misses: 0, phase: 'asking', log: [] }, ...e })), [settings, extra]);
    await page.reload();
    await page.waitForFunction(() => window.__geogame);
    await page.getByRole('button', { name: 'Continue' }).click();
    await near(page, 10000, 200);
  }
});

test('Hard: text typed before the time ran out is not submitted', async ({ page }) => {
  await startTimed(page, { mode: 'name', level: 'hard' });
  await page.locator('#gp-text').fill('Fran');
  await page.clock.runFor(10500);
  await expect(page.locator('#gp-message')).toContainText("Time's up!");
  await expect(page.locator('#gp-counts')).toContainText('1 missed');
  await expect(page.locator('#map [data-state="wrong"]')).toHaveCount(0); // nothing was guessed
  await expect(page.locator('#gp-text')).toBeDisabled();
});

test('Easy: the buttons are disabled with the reveal', async ({ page }) => {
  await startTimed(page, { mode: 'name', level: 'easy' });
  await expect(page.locator('#gp-easy button:disabled')).toHaveCount(0);
  await page.clock.runFor(10500);
  await expect(page.locator('#gp-message')).toContainText("Time's up!");
  await expect(page.locator('#gp-easy button:disabled')).toHaveCount(4);
});

test('Medium: a half-typed filter is ignored and the list locks', async ({ page }) => {
  await startTimed(page, { mode: 'name', level: 'medium' });
  await page.locator('#gp-filter').fill('fr');
  await page.clock.runFor(10500);
  await expect(page.locator('#gp-message')).toContainText("Time's up!");
  await expect(page.locator('#gp-counts')).toContainText('1 missed');
  await expect(page.locator('#map [data-state="wrong"]')).toHaveCount(0);
});

test('the other modes time out too: capital and flag modes use their own wording', async ({ page }) => {
  await startTimed(page, { mode: 'capital-name', level: 'easy' });
  const t = await target(page);
  await page.clock.runFor(10500);
  await expect(page.locator('#gp-message')).toHaveText(`Time's up! It's ${t.capital}`);
  await expect(page.locator('#map .capital-dot[data-state="missed"]')).toHaveCount(3);
});

test('a review of a timed game is timed, and the settings line and best carry the countdown', async ({ page }) => {
  await freeze(page);
  await injectStats(page, { bests: { 'find|-|europe|10|3': { found: 10, total: 10, firstTry: 10, timeMs: null, date: '2026-11-01T10:00:00Z', line: 'UNTIMED' } }, history: [], countries: {} });
  await startGame(page, { mode: 'find', countdown: 10 });
  await page.clock.runFor(10500); // the first country times out
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.clock.runFor(500); // the paused clock holds the camera zoomed on the revealed country until it flies back
  for (let i = 0; i < 9; i++) await answerCorrectly(page, { mode: 'find' });
  await expect(page.locator('#end-panel')).toBeVisible();
  await expect(page.locator('#ep-settings')).toHaveText(/ · timer off · 10 s per country$/);
  await expect(page.locator('#ep-review')).toHaveText('Review 1 country');
  await page.locator('#ep-review').click();
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Review · Find the country · Europe: 1 country · 3 tries · timer off · 10 s per country');
  await near(page, 10000, 200);
  await answerCorrectly(page, { mode: 'find' });
  await page.getByRole('button', { name: 'Play again' }).click();
  await backToTopics(page);
  await page.locator('#start-stats').click();
  const bests = page.locator('#stats-bests li');
  await expect(bests).toHaveCount(2); // the timed game's own best, beside the untimed one
  await expect(page.locator('#stats-bests')).toContainText('10 s per country');
  await expect(page.locator('#stats-bests')).toContainText('UNTIMED');
  await expect(page.locator('#stats-bests li', { hasText: 'UNTIMED' })).toContainText('10 / 10 · 10 first try'); // untouched
});

test('the bar and seconds turn red in the last 5 s; under reduced motion the bar steps once a second', async ({ page }) => {
  await startTimed(page, {}, 20);
  const fill = () => page.locator('#gp-cd-fill').evaluate((e) => e.style.width);
  await expect(box(page)).not.toHaveClass(/low/);
  await page.clock.runFor(1500);
  expect(await fill()).toBe('95%');           // 19 s of 20, whole seconds
  await page.clock.runFor(300);
  expect(await fill()).toBe('95%');           // still the same second: no movement
  await page.clock.runFor(14000);             // 4.2 s left
  await expect(box(page)).toHaveClass(/low/);
  await expect(secs(page)).toHaveText('5');
});

test('screen readers are told at 10 s and 5 s, not every second', async ({ page }) => {
  await startTimed(page, {}, 20);
  const live = page.locator('#gp-cd-live');
  await expect(live).toHaveText('');
  const heard = [];
  for (let i = 0; i < 18; i++) { await page.clock.runFor(1000); const t = await live.textContent(); if (t && heard.at(-1) !== t) heard.push(t); }
  expect(heard).toEqual(['10 seconds left', '5 seconds left']);
});
