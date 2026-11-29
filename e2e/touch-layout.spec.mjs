import { test, expect, openGame, chooseSettings, play, startGame, target, countryEl, playRound, answerCorrectly, injectStats } from './helpers.mjs';

// Layouts on touch screens: a phone in portrait (bottom sheets), a phone in landscape and a tablet (side panels, compacted when short).
const SCREENS = [
  { name: 'phone portrait', width: 390, height: 844, narrow: true },
  { name: 'phone landscape', width: 844, height: 390, narrow: false },
  { name: 'tablet portrait', width: 768, height: 1024, narrow: true },
  { name: 'tablet landscape', width: 1024, height: 768, narrow: false },
];
const MODES = [
  { mode: 'find' }, { mode: 'name', level: 'easy' }, { mode: 'name', level: 'medium' }, { mode: 'name', level: 'hard' },
  { mode: 'flag-name' }, { mode: 'flag-pick', level: 'easy' }, { mode: 'capital-name', level: 'easy' }, { mode: 'capital-find' }, { mode: 'flag-match' },
];

const inside = (box, w, h, label) => {
  expect(box, label).toBeTruthy();
  expect(box.x, `${label} left`).toBeGreaterThanOrEqual(-0.5);
  expect(box.y, `${label} top`).toBeGreaterThanOrEqual(-0.5);
  expect(box.x + box.width, `${label} right`).toBeLessThanOrEqual(w + 0.5);
  expect(box.y + box.height, `${label} bottom`).toBeLessThanOrEqual(h + 0.5);
};
const noHorizontalScroll = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

for (const scheme of ['light', 'dark']) for (const screen of SCREENS) {
  test.describe(`${screen.name} (${scheme})`, () => {
    test.use({ viewport: { width: screen.width, height: screen.height }, colorScheme: scheme });
    const { width: W, height: H } = screen;

    test('the topic overlay, the setup dock and its menu stay inside the screen, and every control can be reached', async ({ page }) => {
      await openGame(page);
      inside(await page.locator('#start-overlay .topic-card').boundingBox(), W, H, 'topic card');
      expect(await noHorizontalScroll(page)).toBe(true);
      const overflow = await page.locator('#start-overlay .topic-card').evaluate((c) => ({ scrolls: c.scrollHeight > c.clientHeight, y: getComputedStyle(c).overflowY }));
      if (overflow.scrolls) expect(overflow.y).toBe('auto'); // taller than the screen? it scrolls inside
      for (const sel of ['.topic-tile[data-topic="countries"]', '.topic-tile[data-topic="capitals"]', '.topic-tile[data-topic="explore"]', '#start-stats']) { await page.locator(sel).scrollIntoViewIfNeeded(); inside(await page.locator(sel).boundingBox(), W, H, sel); }
      // Explore (M22): its dock and menu stay inside the screen too
      await page.locator('.topic-tile[data-topic="explore"]').click();
      inside(await page.locator('#explore-top').boundingBox(), W, H, 'explore chip');
      inside(await page.locator('#explore-btn').boundingBox(), W, H, 'explore button');
      await page.locator('#explore-btn').click();
      inside(await page.locator('#explore-menu').boundingBox(), W, H, 'explore menu');
      expect(await noHorizontalScroll(page)).toBe(true);
      await page.keyboard.press('Escape');
      await page.locator('#explore-back').click();
      await page.locator('.topic-tile[data-topic="flags"]').click();
      inside(await page.locator('#setup-dock').boundingBox(), W, H, 'setup dock');
      for (const sel of ['#start-play', '#setup-back', '#opt-mode-flag-match']) { await page.locator(sel).scrollIntoViewIfNeeded(); inside(await page.locator(sel).boundingBox(), W, H, sel); }
      await page.locator('#setup-rows [data-row="help"]').click();
      inside(await page.locator('#setup-menu').boundingBox(), W, H, 'help menu');
      expect(await noHorizontalScroll(page)).toBe(true);
      // the menu's choices fit its width (no clipped segmented control)
      const clipped = await page.evaluate(() => [...document.querySelectorAll('#setup-menu .seg')].filter((s) => s.getBoundingClientRect().right > document.querySelector('#setup-menu').getBoundingClientRect().right + 1).length);
      expect(clipped).toBe(0);
    });

    for (const m of MODES) {
      test(`${m.mode}${m.level ? ` (${m.level})` : ''}: the game panel is inside the screen and the zoom buttons are clear of it`, async ({ page }) => {
        await startGame(page, { ...m, region: 'europe', count: 10, timer: false });
        const panel = await page.locator('#game-panel').boundingBox();
        inside(panel, W, H, 'game panel');
        expect(await noHorizontalScroll(page)).toBe(true);
        if (screen.narrow) {
          expect(panel.y + panel.height).toBeGreaterThanOrEqual(H - 1); // docked to the bottom
          expect(panel.width).toBeGreaterThanOrEqual(W - 1);
          expect(panel.height).toBeLessThanOrEqual(H * 0.5 + 1);
          const buttons = await page.locator('.zoom-controls').boundingBox();
          expect(buttons.y + buttons.height, 'zoom buttons clear of the sheet').toBeLessThanOrEqual(panel.y + 1);
        }
        // the panel never covers the zoom buttons
        const zoom = await page.locator('#zoom-in').boundingBox();
        const overlaps = !(zoom.x + zoom.width <= panel.x || zoom.x >= panel.x + panel.width || zoom.y + zoom.height <= panel.y || zoom.y >= panel.y + panel.height);
        expect(overlaps, 'the panel covers the + button').toBe(false);
      });
    }

    test('Name the country: the highlighted country is in the free part of the map, not under the panel', async ({ page }) => {
      await startGame(page, { mode: 'name', level: 'easy', region: 'europe', count: 10, timer: false });
      const t = await target(page);
      const country = await countryEl(page, t.id).boundingBox();
      const panel = await page.locator('#game-panel').boundingBox();
      const cx = country.x + country.width / 2, cy = country.y + country.height / 2;
      const underPanel = cx >= panel.x && cx <= panel.x + panel.width && cy >= panel.y && cy <= panel.y + panel.height;
      expect(underPanel, `target centre (${Math.round(cx)}, ${Math.round(cy)}) is under the panel`).toBe(false);
      expect(cx).toBeGreaterThan(0);
      expect(cx).toBeLessThan(W);
      expect(cy).toBeGreaterThan(0);
      expect(cy).toBeLessThan(H);
    });

    test('the pause menu and the end screen fit, and the end screen\'s lists scroll inside it', async ({ page }) => {
      await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: false });
      await page.getByRole('button', { name: 'Pause' }).click();
      inside(await page.locator('#pause-overlay .card').boundingBox(), W, H, 'pause card');
      await page.getByRole('button', { name: 'Resume' }).click();
      await playRound(page, { mode: 'find' }, 10, (i) => (i < 4 ? 'miss' : 'ok'));
      const end = await page.locator('#end-panel').boundingBox();
      inside(end, W, H, 'end panel');
      if (screen.narrow) {
        expect(end.width).toBeGreaterThanOrEqual(W - 1);
        expect(end.y + end.height).toBeGreaterThanOrEqual(H - 1);
        expect(end.height).toBeLessThanOrEqual(H * 0.58 + 1);
        const buttons = await page.locator('.zoom-controls').boundingBox();
        expect(buttons.y + buttons.height).toBeLessThanOrEqual(end.y + 1);
      }
      expect(await page.locator('#end-panel').evaluate((e) => getComputedStyle(e).overflowY)).toBe('auto'); // a long list scrolls inside the panel
      await page.locator('#ep-again').scrollIntoViewIfNeeded();
      inside(await page.locator('#ep-again').boundingBox(), W, H, 'Play again');
    });

    test('the Stats panel fits and scrolls inside, with its buttons reachable', async ({ page }) => {
      await injectStats(page, { bests: {}, history: Array.from({ length: 20 }, (_, i) => ({ date: `2026-11-${String(i + 1).padStart(2, '0')}T10:00:00Z`, line: `Find the country · Europe: 10 of 49 countries · 3 tries · timer off`, mode: 'find', kind: 'game', found: 10, total: 10, firstTry: 9, missed: 0, timeMs: null, endedEarly: false, best: false })), countries: {} });
      await openGame(page);
      await page.locator('#start-stats').click();
      inside(await page.locator('#stats-overlay .card').boundingBox(), W, H, 'stats card');
      for (const sel of ['#stats-close', '#stats-reset']) { await page.locator(sel).scrollIntoViewIfNeeded(); inside(await page.locator(sel).boundingBox(), W, H, sel); }
      expect(await noHorizontalScroll(page)).toBe(true);
    });
  });
}

// --- M20: the end panel on a phone in portrait is a bottom sheet that can be dragged up ---
test.describe('end sheet (phone portrait)', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  test('the handle drags the sheet up to nearly full height and back, and a tap toggles it', async ({ page }) => {
    await startGame(page, { mode: 'find', region: 'europe', count: 10, timer: false });
    await playRound(page, { mode: 'find' }, 10, (i) => (i < 4 ? 'miss' : 'ok'));
    const h0 = (await page.locator('#end-panel').boundingBox()).height;
    expect(h0).toBeLessThanOrEqual(844 * 0.58 + 1);
    const handle = await page.locator('#ep-handle').boundingBox();
    expect(handle.height).toBeGreaterThanOrEqual(24);
    const x = handle.x + handle.width / 2, y = handle.y + handle.height / 2;
    const cdp = await page.context().newCDPSession(page);
    const send = (type, yy) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: yy, id: 0 }] });
    await send('touchStart', y);
    for (let i = 1; i <= 6; i++) await send('touchMove', y - i * 60);
    await send('touchEnd', 0);
    await expect.poll(async () => (await page.locator('#end-panel').boundingBox()).height).toBeGreaterThan(844 * 0.85);
    await page.locator('#ep-handle').tap(); // a tap toggles back
    await expect.poll(async () => (await page.locator('#end-panel').boundingBox()).height).toBeLessThanOrEqual(844 * 0.6);
  });
});
