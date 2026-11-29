import { test, expect, openGame, chooseSettings, play, startGame, target, clickCountry, injectStats, optionRow, showOption } from './helpers.mjs';

const BESTS = { 'find|-|europe|all|3': { found: 47, total: 49, firstTry: 41, timeMs: 723000, date: '2026-11-28T18:15:00Z', line: 'x' } };

test('Flag hint is Off by default, and the row is only in Find the country', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find' });
  await showOption(page, 'Flag hint');
  await expect(optionRow(page, 'Flag hint')).toBeVisible();
  await expect(optionRow(page, 'Flag hint').locator('input:checked')).toHaveValue('off');
  for (const mode of ['name', 'flag-name', 'flag-pick', 'capital-name', 'capital-find']) {
    await chooseSettings(page, { mode });
    // The Help menu (if the mode has one) has no Flag hint in it.
    const help = page.locator('#setup-rows [data-row="help"]');
    if (await help.count()) { await help.click(); await expect(optionRow(page, 'Flag hint'), mode).toHaveCount(0); }
  }
});

test('Off: the prompt is just the name. On: the target\'s flag sits beside it before any answer', async ({ page }) => {
  await startGame(page, {});
  await expect(page.locator('#gp-prompt img')).toHaveCount(0);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await chooseSettings(page, { mode: 'find', flagHint: true });
  await play(page);
  const t = await target(page);
  await expect(page.locator('#gp-prompt')).toContainText(t.name);
  const img = page.locator('#gp-prompt img.gp-prompt-flag');
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('src', /flags\/[a-z]{2}\.svg/);
  await clickCountry(page, t.id);
  await expect(page.locator('#gp-counts')).toContainText('1 /');
});

test('the hinted best is kept apart from the unhinted one, and the settings line says so', async ({ page }) => {
  await injectStats(page, { bests: BESTS });
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: null, tries: 3, flagHint: false });
  await expect(page.locator('#start-best')).toHaveText('Best: 47 / 49 · 41 first try · 12:03');
  await chooseSettings(page, { flagHint: true });
  await expect(page.locator('#start-best')).toHaveText('No best yet for these options');
  await expect(page.locator('#setup-rows [data-row="help"] .row-value')).toContainText('Flag hint');
  await play(page);
  expect(await page.evaluate(() => window.__geogame.settings())).toContain('flag hint');
});
