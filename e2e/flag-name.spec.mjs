import { test, expect, startGame, target, countryNames, clickCountry, countryEl, wrongNeighbour } from './helpers.mjs';

const message = (page) => page.locator('#gp-message');
const tries = (page) => page.locator('#gp-tries');
const viewBox = (page) => page.locator('#map').getAttribute('viewBox');

test('the question flag never names its country', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const t = await target(page);
  const img = page.locator('#gp-flag-question img');
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('alt', '');
  await expect(img).toHaveAttribute('aria-label', 'Flag to identify');
  expect(await page.locator('#gp-flag-question').innerHTML()).not.toContain(t.name);
  await expect(page.locator('#gp-prompt')).toBeHidden();
});

test('nothing is highlighted and the view does not move before answering', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const before = await viewBox(page);
  await expect(page.locator('#map [data-target]')).toHaveCount(0);
  await expect(page.locator('#map [data-highlight]')).toHaveCount(0);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  expect(await viewBox(page)).toBe(before);
});

test('the map carries country-name labels', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  await expect(page.locator('#map .labels').first()).toBeVisible();
});

test('Country names on map Off: the labels are gone', async ({ page }) => {
  await startGame(page, { mode: 'flag-name', showNames: false });
  await expect(page.locator('#map .labels text:visible')).toHaveCount(0);
  const t = await target(page);
  await clickCountry(page, t.id); // still playable without the labels
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('a correct click turns green and shows ✓ with the country\'s flag', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const t = await target(page);
  await clickCountry(page, t.id);
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
  await expect(message(page)).toContainText(`✓ ${t.name}`);
  await expect(message(page).locator('img')).toHaveAttribute('alt', `Flag of ${t.name}`);
  expect((await target(page)).id).not.toBe(t.id);
});

test('a wrong click says how far out, with the clicked country\'s flag', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const t = await target(page);
  const wrong = wrongNeighbour(t.id);
  const names = await countryNames(page);
  await clickCountry(page, wrong);
  await expect(countryEl(page, wrong)).toHaveAttribute('data-state', 'wrong');
  await expect(message(page)).toContainText('km out');
  await expect(message(page).locator('img')).toHaveAttribute('alt', `Flag of ${names[wrong]}`);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
});

test('a hint shows on the last try, and never with 1 try', async ({ page }) => {
  await startGame(page, { mode: 'flag-name' });
  const t = await target(page);
  const first = wrongNeighbour(t.id);
  await clickCountry(page, first);
  await expect(page.locator('#gp-hint')).toBeHidden();
  await clickCountry(page, wrongNeighbour(t.id, [first]));
  await expect(page.locator('#gp-hint')).toBeVisible();
});

test('with 1 try there is no hint and a miss reveals the country', async ({ page }) => {
  await startGame(page, { mode: 'flag-name', tries: 1 });
  const t = await target(page);
  await clickCountry(page, wrongNeighbour(t.id));
  await expect(page.locator('#gp-hint')).toBeHidden();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'missed');
});
