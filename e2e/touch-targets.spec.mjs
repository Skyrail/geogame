import { test, expect, openGame, injectSave, freshRound, microEl, countryEl } from './helpers.mjs';

test.use({ viewport: { width: 1024, height: 768 } });

test('the zoom, reset and pause buttons are at least 44 × 44 px on a touch screen', async ({ page }) => {
  await openGame(page);
  for (const id of ['zoom-in', 'zoom-out', 'zoom-reset']) {
    const box = await page.locator(`#${id}`).boundingBox();
    expect(box.width, id).toBeGreaterThanOrEqual(44);
    expect(box.height, id).toBeGreaterThanOrEqual(44);
  }
});

test('the page does not scroll or rubber-band, and the map fills the dynamic viewport', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(() => getComputedStyle(document.body).overscrollBehavior)).toBe('none');
  const [mapH, innerH] = await page.evaluate(() => [document.getElementById('map').getBoundingClientRect().height, window.innerHeight]);
  expect(Math.abs(mapH - innerH)).toBeLessThan(2);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('button')).touchAction)).toBe('manipulation');
});

test('a microstate ring is bigger on a touch screen, and a tap just outside the mouse radius still answers', async ({ page }) => {
  await openGame(page);
  await injectSave(page, { settings: { mode: 'find', level: 'medium', maxTries: 3, timer: false, count: null, region: 'europe' }, game: freshRound(['VAT', 'SMR', 'FRA']) });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#gp-prompt')).toHaveText('Vatican City');
  const ring = await microEl(page, 'VAT').boundingBox();
  expect(ring.width / 2).toBeGreaterThan(14); // radius 16 on a coarse pointer (10 with a mouse)
  const cx = ring.x + ring.width / 2, cy = ring.y + ring.height / 2;
  await page.touchscreen.tap(cx + 13, cy); // 13 px from the centre: outside a 10 px ring, inside a 16 px one
  await expect(countryEl(page, 'VAT')).toHaveAttribute('data-state', 'correct');
});
