import { test, expect, openGame, startGame, clickOcean, clickCountry, target } from './helpers.mjs';

// The terrain background (an experiment): a relief picture behind the outlines, switched in the globe popover.
const bg = (page) => page.locator('#map image.terrain-bg');
async function setBackground(page, value) {
  if (!(await page.locator('#map-popover').isVisible())) await page.locator('#map-btn').click();
  await page.locator('#map-popover select[id$="-background"]').selectOption(value);
}

test('off by default; the Background choice puts the relief behind every world copy and takes it away again', async ({ page }) => {
  await openGame(page);
  await expect(bg(page)).toHaveCount(0);
  await expect(page.locator('#map')).not.toHaveClass(/terrain/);
  await setBackground(page, 'standard');
  await expect(bg(page)).toHaveCount(3); // the world and its two wrap copies
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/equal-earth\.webp$/);
  await expect(page.locator('#map')).toHaveClass(/terrain/);
  await setBackground(page, 'plain');
  await expect(bg(page)).toHaveCount(0);
});

test('light is the smaller set for phones: the same picture from terrain/light/, switchable and remembered', async ({ page }) => {
  await openGame(page);
  await setBackground(page, 'light');
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/light\/equal-earth\.webp$/);
  await setBackground(page, 'standard');
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/equal-earth\.webp$/);
  await setBackground(page, 'light');
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/light\/equal-earth\.webp$/);
});

test('the picture follows the projection and centre, and the choice is remembered', async ({ page }) => {
  await openGame(page);
  await setBackground(page, 'standard');
  await page.locator('#map-popover select[id$="-projection"]').selectOption('mercator');
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/mercator\.webp$/);
  await page.locator('#map-popover select[id$="-centre"]').selectOption('pacific');
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/mercator-pacific\.webp$/);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(bg(page).first()).toHaveAttribute('href', /terrain\/mercator-pacific\.webp$/);
});

test('every picture exists and is a real image', async ({ page }) => {
  await openGame(page);
  for (const dir of ['terrain', 'terrain/light']) {
    for (const name of ['equal-earth', 'equal-earth-pacific', 'mercator', 'mercator-pacific', 'winkel-tripel', 'winkel-tripel-pacific']) {
      const r = await page.request.get(`./${dir}/${name}.webp`);
      expect(r.status(), `${dir}/${name}`).toBe(200);
      expect(r.headers()['content-type']).toBe('image/webp');
    }
  }
});

test('the picture never takes clicks: the sea is still the sea and a game plays as before', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: {}, map: { projection: 'equal-earth', centre: null, terrain: 'standard' } })));
  await startGame(page, { mode: 'find' });
  await expect(bg(page).first()).toBeAttached();
  const t = await target(page);
  await clickOcean(page); // would throw if the picture covered every free point
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left'); // a click on the sea costs nothing
  await clickCountry(page, t.id);
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found');
});
