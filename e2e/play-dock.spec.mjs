// The play dock: one dock at the bottom for every mode, with a progress bar, the prompt and tries, the answer area and the message line.
import { test, expect, startGame, answerCorrectly, answerWrongly, target, playRound } from './helpers.mjs';

const MODES = [
  { mode: 'find' }, { mode: 'name', level: 'easy' }, { mode: 'name', level: 'medium' }, { mode: 'name', level: 'hard' },
  { mode: 'flag-name' }, { mode: 'flag-pick', level: 'easy' }, { mode: 'capital-name', level: 'easy' }, { mode: 'capital-find' }, { mode: 'flag-match' },
];

for (const m of MODES) {
  test(`${m.mode}${m.level ? ` (${m.level})` : ''}: the dock is centred at the bottom of the screen, with a progress bar and the pause chip`, async ({ page }) => {
    await startGame(page, { ...m, region: 'europe', count: 10, timer: true });
    const dock = await page.locator('#game-panel').boundingBox();
    expect(dock.y + dock.height).toBeGreaterThan(700); // at the bottom of 720
    expect(dock.width).toBeLessThanOrEqual(861);
    expect(Math.abs(dock.x + dock.width / 2 - 640)).toBeLessThan(2); // centred
    await expect(page.locator('#gp-progress i')).toHaveCount(10);
    await expect(page.locator('#gp-progress-label')).toHaveText('1 of 10');
    await expect(page.locator('#gp-progress i[data-s="current"]')).toHaveCount(1);
    await expect(page.locator('#gp-context')).not.toBeEmpty();
    const pause = await page.getByRole('button', { name: 'Pause' }).boundingBox();
    expect(pause.x).toBeLessThan(40);
    expect(pause.y).toBeLessThan(40); // top left
  });
}

test('the context label names the topic, the way to play and the region', async ({ page }) => {
  await startGame(page, { mode: 'capital-name', level: 'easy', region: 'europe' });
  await expect(page.locator('#gp-context')).toHaveText('Capitals · Name it · Europe');
});

test('segments turn green for a found country and red for a missed one; the clock and tries sit in the dock', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: true });
  await expect(page.locator('#gp-time')).toBeVisible();
  await expect(page.locator('#gp-tries i')).toHaveCount(3);
  await answerCorrectly(page, { mode: 'find' });
  await expect(page.locator('#gp-progress i[data-s="ok"]')).toHaveCount(1);
  await expect(page.locator('#gp-progress-label')).toHaveText('2 of 10');
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(page.locator('#gp-progress i[data-s="bad"]')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(page.locator('#gp-progress i[data-s="current"]')).toHaveCount(1);
  await expect(page.locator('#gp-progress i[data-s="todo"]')).toHaveCount(7);
});

test('a round of more than 50 is a single split bar', async ({ page }) => {
  await startGame(page, { mode: 'find', region: null, count: null, timer: false });
  await expect(page.locator('#gp-progress')).toHaveAttribute('data-kind', 'bar');
  await expect(page.locator('#gp-progress i')).toHaveCount(3);
  await expect(page.locator('#gp-progress-label')).toHaveText(/^1 of 1\d\d$/);
  await answerCorrectly(page, { mode: 'find' });
  expect(await page.locator('#gp-progress .gp-bar-ok').evaluate((e) => e.style.flexGrow)).toBe('1');
});

test('the countdown is a thin bar under the progress bar, and the status counts stay for screen readers', async ({ page }) => {
  await startGame(page, { mode: 'find', region: 'europe', count: 10, countdown: 30 });
  const cd = await page.locator('.gp-cd-bar').boundingBox();
  expect(cd.height).toBeLessThanOrEqual(10);
  const prog = await page.locator('#gp-progress').boundingBox();
  expect(cd.y).toBeGreaterThan(prog.y);
  await expect(page.locator('#gp-counts')).toHaveText('0 / 10 found · 0 missed');
  expect(await page.locator('#gp-status').evaluate((e) => getComputedStyle(e).position)).toBe('absolute'); // visually hidden
});

test('the map keeps its subject clear of the dock: the first country is above it', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'easy', region: 'europe', count: 10 });
  const t = await target(page);
  const dock = await page.locator('#game-panel').boundingBox();
  const box = await page.locator(`#map .countries [data-id="${t.id}"]`).first().boundingBox();
  expect(box.y + box.height / 2).toBeLessThan(dock.y);
});
