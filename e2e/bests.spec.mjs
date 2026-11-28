import { test, expect, startGame, play, target, playRound } from './helpers.mjs';

const badge = (page) => page.locator('#ep-badge');
const bestRow = (page) => page.locator('#ep-summary dt', { hasText: /^Best$/ });

test('the first finished game is a new best', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await playRound(page, { mode: 'find' }, 10);
  await expect(badge(page)).toBeVisible();
  await expect(badge(page)).toHaveText('New best!');
  await expect(bestRow(page)).toHaveCount(0);
});

test('a worse replay shows the standing best instead', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await playRound(page, { mode: 'find' }, 10);
  await expect(badge(page)).toBeVisible();
  await page.getByRole('button', { name: 'Play again' }).click();
  await play(page);
  await playRound(page, { mode: 'find' }, 10, (i) => (i === 0 ? 'miss' : 'ok'));
  await expect(badge(page)).toBeHidden();
  await expect(bestRow(page)).toHaveCount(1);
  await expect(page.locator('#ep-summary dd').last()).toHaveText('10 / 10 · 10 first try');
});

test('a better replay is a new best again', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await playRound(page, { mode: 'find' }, 10, (i) => (i === 0 ? 'miss' : 'ok'));
  await expect(badge(page)).toBeVisible(); // the first game on these options
  await page.getByRole('button', { name: 'Play again' }).click();
  await play(page);
  await playRound(page, { mode: 'find' }, 10);
  await expect(badge(page)).toBeVisible();
});

test('a game ended early shows neither the badge nor a Best row', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await page.getByRole('button', { name: 'Pause' }).click();
  await page.locator('#pause-end').click();
  await page.locator('#pause-end').click();
  await expect(page.locator('#ep-title')).toHaveText('Game ended');
  await expect(badge(page)).toBeHidden();
  await expect(bestRow(page)).toHaveCount(0);
});

test('a review shows neither the badge nor a Best row', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await playRound(page, { mode: 'find' }, 10, (i) => (i === 0 ? 'miss' : 'ok'));
  await page.locator('#ep-review').click();
  await playRound(page, { mode: 'find' }, 1);
  await expect(page.locator('#ep-title')).toHaveText('Review done!');
  await expect(badge(page)).toBeHidden();
  await expect(bestRow(page)).toHaveCount(0);
});
