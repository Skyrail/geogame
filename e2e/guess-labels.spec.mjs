import { test, expect, startGame, target } from './helpers.mjs';

// M18: a wrongly guessed country is named on the map until the next question (Name the country and Name the capital).
const visibleGuessLabels = (page) => page.locator('#map .world:first-of-type .guess-labels text:visible');
const wrongTwo = (t) => ['Germany', 'Italy', 'France'].filter((n) => n !== t.name).slice(0, 2);

for (const mode of ['name', 'capital-name']) {
  test(`${mode}: two wrong guesses show two labels, and Next clears them`, async ({ page }) => {
    await startGame(page, { mode, level: 'hard', tries: 5 });
    const t = await target(page);
    await expect(visibleGuessLabels(page)).toHaveCount(0);
    for (const name of wrongTwo(t)) {
      const country = mode === 'name' ? name : { Germany: 'Berlin', Italy: 'Rome', France: 'Paris' }[name];
      await page.locator('#gp-text').fill(country);
      await page.locator('#gp-text').press('Enter');
    }
    await expect(visibleGuessLabels(page)).toHaveCount(2);
    await expect(visibleGuessLabels(page).first()).toHaveText(/Germany|Italy|France/);
    await page.locator('#gp-skip').click();
    await expect(visibleGuessLabels(page)).toHaveCount(2); // a reveal keeps them
    await page.locator('#gp-next').click();
    await expect(visibleGuessLabels(page)).toHaveCount(0);
  });
}

test('a guess outside the region still gets its label', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'hard', region: 'europe', count: 10, tries: 5 });
  await page.locator('#gp-text').fill('Japan');
  await page.locator('#gp-text').press('Enter');
  await expect(visibleGuessLabels(page)).toHaveText(['Japan']);
});

test('Pick the flag shows no guess labels', async ({ page }) => {
  await startGame(page, { mode: 'flag-pick', level: 'easy', tries: 5 });
  const t = await target(page);
  await page.locator('#gp-flags button:not([data-id="' + t.id + '"])').first().click();
  await expect(visibleGuessLabels(page)).toHaveCount(0);
});
