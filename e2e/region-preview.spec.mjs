// While the dock is open the chosen region is previewed on the map.
import { test, expect, openGame, openSetup, openRow, chooseSettings, countryEl, viewBox, clickCountryBox, play } from './helpers.mjs';

const outside = (page, id) => countryEl(page, id).evaluate((e) => e.hasAttribute('data-outside'));
const inside = (page, id) => countryEl(page, id).evaluate((e) => e.hasAttribute('data-inside'));
const fillOf = (page, id) => countryEl(page, id).evaluate((e) => getComputedStyle(e).fill);

test('picking Europe greys a non-European country, highlights a European one, labels the region and flies the camera', async ({ page }) => {
  await openGame(page);
  const world = await viewBox(page);
  await openSetup(page, 'countries');
  await expect(page.locator('#region-label')).toHaveText(/^World · \d+ countries$/);
  expect(await outside(page, 'BRA')).toBe(false); // World: nothing is grey
  await openRow(page, 'region');
  await page.locator('#opt-region').selectOption('europe');
  await expect(page.locator('#region-label')).toHaveText(/^Europe · 49 countries$/);
  expect(await outside(page, 'BRA')).toBe(true);
  expect(await outside(page, 'FRA')).toBe(false);
  expect(await inside(page, 'FRA')).toBe(true);
  expect(await inside(page, 'BRA')).toBe(false);
  expect(await fillOf(page, 'BRA')).not.toBe(await fillOf(page, 'FRA'));
  await expect.poll(async () => (await viewBox(page))[2]).toBeLessThan(world[2] * 0.85); // the camera is on Europe now
});

test('switching to World clears the grey, the highlight and the label colouring, and shows the whole map again', async ({ page }) => {
  await openGame(page);
  const world = await viewBox(page);
  await chooseSettings(page, { mode: 'find', region: 'europe' });
  expect(await outside(page, 'BRA')).toBe(true);
  await chooseSettings(page, { region: null });
  await expect(page.locator('#region-label')).toHaveText(/^World · \d+ countries$/);
  expect(await outside(page, 'BRA')).toBe(false);
  expect(await inside(page, 'FRA')).toBe(false);
  const back = await viewBox(page);
  expect(Math.abs(back[2] - world[2])).toBeLessThan(world[2] * 0.25);
});

test('the dock covers the bottom of the map: the preview is framed above it', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe' });
  const dock = await page.locator('#setup-dock').boundingBox();
  await expect.poll(async () => { const fra = await countryEl(page, 'DEU').boundingBox(); return fra.y + fra.height; }).toBeLessThan(dock.y + 2);
});

test('clicking the map in setup does nothing', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe' });
  await clickCountryBox(page, 'FRA');
  await expect(page.locator('#setup-dock')).toBeVisible();
  await expect(page.locator('#game-panel')).toBeHidden();
  expect(await countryEl(page, 'FRA').getAttribute('data-state')).not.toMatch(/^(correct|wrong|missed)$/); // (just hovered: the box's middle is now on France itself)
});

test('going back to the topics, or playing, clears the preview', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe' });
  await page.locator('#setup-back').click();
  await expect(page.locator('#region-label')).toBeHidden();
  expect(await outside(page, 'BRA')).toBe(false);
  expect(await inside(page, 'FRA')).toBe(false);
  await openSetup(page, 'countries');
  await expect(page.locator('#region-label')).toHaveText(/^Europe/); // the remembered region is previewed again
  await play(page);
  await expect(page.locator('#region-label')).toBeHidden();
  expect(await inside(page, 'FRA')).toBe(false); // the game's own grey-out takes over (no highlight)
  expect(await outside(page, 'BRA')).toBe(true);
});

test('the preview survives a change of projection from the map popover', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', region: 'europe' });
  await page.locator('#map-btn').click();
  await page.locator('#map-popover .map-select').first().selectOption('mercator');
  expect(await outside(page, 'BRA')).toBe(true);
  expect(await inside(page, 'FRA')).toBe(true);
  await expect(page.locator('#region-label')).toHaveText(/^Europe/);
});
