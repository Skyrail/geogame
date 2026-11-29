import { test, expect, startGame, target } from './helpers.mjs';

// M18: common English short forms and former names are accepted (the alt-name rules are unit-tested; this checks the live paths).
const CASES = [['UK', 'United Kingdom'], ['Burma', 'Myanmar'], ['Ivory Coast', "Côte d'Ivoire"]];

test('Hard: an alternative name is understood as that country', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'hard', region: null, count: null, tries: 5 });
  for (const [typed, name] of CASES) {
    const t = await target(page);
    if (t.name === name) continue; // that would be the right answer
    await page.locator('#gp-text').fill(typed);
    await page.locator('#gp-text').press('Enter');
    await expect(page.locator('#gp-message')).toContainText(name);
  }
});

test('Medium: the list filter finds a country by its alternative name', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'medium', region: null, count: null });
  for (const [typed, name] of CASES) {
    await page.locator('#gp-filter').fill(typed);
    await expect(page.locator('#gp-list li:visible', { hasText: name }).first()).toBeVisible();
    expect(await page.locator('#gp-list li:visible').count()).toBeLessThan(10);
  }
});
