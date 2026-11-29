import { test, expect, openSetup, openGame, chooseSettings, injectStats } from './helpers.mjs';

const best = (page) => page.locator('#start-best');
const BESTS = {
  'find|-|europe|all|3': { found: 47, total: 49, firstTry: 41, timeMs: 723000, date: '2026-11-28T18:15:00Z', line: 'x' },
  'find|-|europe|20|3': { found: 20, total: 20, firstTry: 18, timeMs: null, date: '2026-11-28T18:15:00Z', line: 'x' },
  'name|hard|europe|all|3': { found: 40, total: 49, firstTry: 30, timeMs: 600000, date: '2026-11-28T18:15:00Z', line: 'x' },
};

test('no stats: no best yet', async ({ page }) => {
  await openGame(page);
  await openSetup(page);
  await expect(best(page)).toHaveText('No best yet for these options');
});

test('the best line follows the selected options', async ({ page }) => {
  await injectStats(page, { bests: BESTS });
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: null, tries: 3 });
  await expect(best(page)).toHaveText('Best: 47 / 49 · 41 first try · 12:03');
  await chooseSettings(page, { count: 20 });
  await expect(best(page)).toHaveText('Best: 20 / 20 · 18 first try');
  await chooseSettings(page, { count: null, tries: 2 });
  await expect(best(page)).toHaveText('No best yet for these options');
  await chooseSettings(page, { tries: 3, region: 'asia' });
  await expect(best(page)).toHaveText('No best yet for these options');
  await chooseSettings(page, { region: 'europe', mode: 'name', level: 'hard' });
  await expect(best(page)).toHaveText('Best: 40 / 49 · 30 first try · 10:00');
  await chooseSettings(page, { level: 'easy' });
  await expect(best(page)).toHaveText('No best yet for these options');
});

test('the timer option does not change the best line', async ({ page }) => {
  await injectStats(page, { bests: BESTS });
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe', count: null, tries: 3, timer: true });
  await expect(best(page)).toHaveText('Best: 47 / 49 · 41 first try · 12:03');
  await chooseSettings(page, { timer: false });
  await expect(best(page)).toHaveText('Best: 47 / 49 · 41 first try · 12:03');
});
