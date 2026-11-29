import { test, expect, startGame, target, countryEl } from './helpers.mjs';

// Skips one country (so it is missed), then ends the game from the pause menu: two clicks within the confirm window.
async function missOneThenEnd(page) {
  const t = await target(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await page.getByRole('button', { name: 'Next →' }).click();
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('#pause-end').click();
  await expect(page.locator('#pause-end')).toHaveText('Sure? End game');
  await page.locator('#pause-end').click();
  await expect(page.locator('#end-panel')).toBeVisible();
  return t;
}

const missedList = (page) => page.locator('#ep-lists section').first();

test('Pick the flag (hard): settings line, flags in the missed list, click to highlight', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'hard' });
  const t = await missOneThenEnd(page);
  await expect(page.locator('#ep-title')).toHaveText('Game ended');
  await expect(page.locator('#ep-settings')).toHaveText(/^Pick the flag \(hard\) · Europe: 10 of \d+ countries · 3 tries · timer off$/);
  await expect(missedList(page).locator('h3')).toHaveText('Missed (1)');
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
  await expect(page.locator('#ep-lists h3', { hasText: 'Not reached' })).toHaveText('Not reached (9)');
  await missedList(page).locator(`button[data-id="${t.id}"]`).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-highlight', '');
});

test('Name the flag: end screen has the settings line and flags', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const t = await missOneThenEnd(page);
  await expect(page.locator('#ep-settings')).toHaveText(/^Name the flag · Europe: 10 of \d+ countries · 3 tries · timer off$/);
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
  await missedList(page).locator(`button[data-id="${t.id}"]`).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-highlight', '');
});

test('Find: flags in the missed list only when Flags beside answers is On', async ({ page }) => {
  await startGame(page, { mode: 'find', showFlags: true });
  await missOneThenEnd(page);
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
});

test('Find with Flags beside answers Off: plain-text missed list', async ({ page }) => {
  await startGame(page, { mode: 'find', showFlags: false });
  const t = await missOneThenEnd(page);
  await expect(page.locator('#ep-settings')).toHaveText(/^Find the country · Europe:/);
  await expect(missedList(page).locator('button')).toHaveCount(1);
  await expect(page.locator('#ep-lists img')).toHaveCount(0);
  await missedList(page).locator(`button[data-id="${t.id}"]`).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-highlight', '');
});

test('Name the country: flags follow the option too', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'easy', showFlags: true });
  await missOneThenEnd(page);
  await expect(missedList(page).locator('button img.ep-flag')).toHaveCount(1);
});

test('Play again returns to the setup dock, with the same options', async ({ page }) => {
  await startGame(page, { mode: 'find', tries: 2 });
  await missOneThenEnd(page);
  await page.getByRole('button', { name: 'Play again' }).click();
  await expect(page.locator('#setup-dock')).toBeVisible();
  await expect(page.locator('#setup-title')).toHaveText('Countries');
  await expect(page.locator('#opt-mode-find')).toBeChecked();
  await expect(page.locator('#setup-rows [data-row="maxTries"] .row-value')).toHaveText('2');
  await page.locator('#setup-back').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#end-panel')).toBeHidden();
});

// --- M20: the end panel ---
import { playRound, answerCorrectly, openGame } from './helpers.mjs';

test('a full-height panel on the right with a big score, three stat boxes and the lists as chips', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: true });
  await playRound(page, { mode: 'find' }, 10, (i) => (i < 2 ? 'miss' : 'ok'));
  const box = await page.locator('#end-panel').boundingBox();
  expect(box.x + box.width).toBeGreaterThan(1279);
  expect(box.width).toBeGreaterThan(400);
  expect(box.width).toBeLessThan(440);
  expect(box.height).toBeGreaterThan(719); // full height
  await expect(page.locator('#ep-score .ep-score-num')).toHaveText('8 / 10');
  await expect(page.locator('#ep-score .ep-score-word')).toHaveText('found');
  const stats = page.locator('#ep-summary .ep-l:not(.sr):not(.best)');
  await expect(stats).toHaveText(['First try', 'Missed', 'Time']);
  await expect(page.locator('#ep-summary .ep-v.c2')).toHaveText('2');
  // chips: rounded buttons that flow in a row, with a hint line
  const chips = missedList(page).locator('li button');
  await expect(chips).toHaveCount(2);
  const [a, b] = await chips.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()));
  expect(Math.abs(a.y - b.y)).toBeLessThan(2); // side by side, not stacked
  expect(await chips.first().evaluate((e) => parseFloat(getComputedStyle(e).borderTopLeftRadius))).toBeGreaterThan(10);
  await expect(missedList(page).locator('.ep-hint')).toHaveText('Tap to see on the map');
});

test('the map stays in view beside the panel: the region is framed left of it, and a chip highlights its country', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: false });
  await playRound(page, { mode: 'find' }, 10, (i) => (i === 0 ? 'miss' : 'ok'));
  const panel = await page.locator('#end-panel').boundingBox();
  const fra = await countryEl(page, 'DEU').boundingBox();
  await expect.poll(async () => { const b = await countryEl(page, 'DEU').boundingBox(); return b.x + b.width; }).toBeLessThan(panel.x + 2);
  const chip = missedList(page).locator('li button').first();
  const id = await chip.getAttribute('data-id');
  await chip.click();
  await expect(chip).toHaveAttribute('aria-current', 'true');
  await expect(countryEl(page, id)).toHaveAttribute('data-highlight', '');
  expect(fra).toBeTruthy();
});

test('Match the flags says "placed correctly"', async ({ page }) => {
  await startGame(page, { mode: 'flag-match', region: 'europe', count: 10, timer: false });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('#pause-end').click();
  await page.locator('#pause-end').click();
  await expect(page.locator('#ep-score .ep-score-word')).toHaveText('placed correctly');
});

test('without a timer the third box is the score in percent', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: false });
  await playRound(page, { mode: 'find' }, 10);
  await expect(page.locator('#ep-summary .ep-l.c3')).toHaveText('Score');
  await expect(page.locator('#ep-summary .ep-v.c3')).toHaveText('100%');
});

test('Topics goes to the topic overlay; Play again to the dock', async ({ page }) => {
  await startGame(page, { mode: 'capital-find', region: 'europe', count: 10, timer: false });
  await playRound(page, { mode: 'capital-find' }, 10);
  await page.locator('#ep-topics').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#end-panel')).toBeHidden();
});

test('Practise these N starts a practice game of the weakest countries', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: false });
  await playRound(page, { mode: 'find' }, 10, (i) => (i < 3 ? 'miss' : 'ok'));
  await expect(page.locator('#ep-practice')).toHaveText('Practise these 3');
  await page.locator('#ep-practice').click();
  await expect(page.locator('#game-panel')).toBeVisible();
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/^Practice · Find the country · Europe: 3 countries/);
});

test('a perfect game has nothing to practise', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: false });
  await playRound(page, { mode: 'find' }, 10);
  await expect(page.locator('#ep-practice')).toBeHidden();
  await expect(page.locator('#ep-again')).toBeVisible();
});
