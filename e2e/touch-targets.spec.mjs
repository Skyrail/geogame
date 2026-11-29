import { test, expect, openGame, openSetup, openRow, startGame, playRound, injectSave, freshRound, microEl, countryEl } from './helpers.mjs';

test.use({ viewport: { width: 1024, height: 768 } });

test('the theme, map, zoom and reset buttons are at least 44 × 44 px on a touch screen', async ({ page }) => {
  await openGame(page);
  for (const id of ['theme-btn', 'map-btn', 'zoom-in', 'zoom-out', 'zoom-reset']) {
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

// Every control a finger meets, in both themes: at least 44 px each way.
const big = async (page, selector, label) => {
  const boxes = await page.locator(selector).evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().width > 0).map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
  expect(boxes.length, `${label}: ${selector} found`).toBeGreaterThan(0);
  for (const [w, h] of boxes) { expect(w, `${label} ${selector} width`).toBeGreaterThanOrEqual(43.5); expect(h, `${label} ${selector} height`).toBeGreaterThanOrEqual(43.5); }
};

for (const scheme of ['light', 'dark']) {
  test.describe(`${scheme} theme`, () => {
    test.use({ colorScheme: scheme });

    test('the topic overlay, the setup dock and its menus have 44 px targets', async ({ page }) => {
      await openGame(page);
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(scheme);
      await big(page, '.topic-tile, #start-stats', 'topics');
      await openSetup(page, 'flags');
      await big(page, '#setup-back, .mode-opt, .setup-row, #start-play', 'dock');
      await openRow(page, 'count');
      await big(page, '#setup-menu .seg label', 'count menu');
      await openRow(page, 'region');
      await big(page, '#opt-region', 'region menu');
    });

    test('the play dock and the end panel have 44 px targets', async ({ page }) => {
      await startGame(page, { mode: 'name', level: 'easy', region: 'europe', count: 10, timer: false });
      await big(page, '#gp-easy button, #gp-skip, #pause-btn', 'play dock');
      await page.getByRole('button', { name: 'Pause' }).click();
      await big(page, '#pause-overlay button', 'pause');
      await page.getByRole('button', { name: 'Resume' }).click();
      await playRound(page, { mode: 'name', level: 'easy' }, 10, (i) => (i < 3 ? 'miss' : 'ok'));
      await big(page, '#ep-actions button, .ep-actions button:not([hidden])', 'end panel');
    });

    test('Stats and the map popover have 44 px targets', async ({ page }) => {
      await openGame(page);
      await page.locator('#start-stats').click();
      await big(page, '#stats-overlay .start-actions button, #stats-overlay .stats-data-actions button:not([hidden])', 'stats');
      await page.locator('#stats-close').click();
      await page.locator('#map-btn').click();
      await big(page, '#map-popover .map-select', 'map popover');
    });
  });
}
