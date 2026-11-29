import { test, expect, startGame, target, clickCountry, countryEl } from './helpers.mjs';

test.describe('centred on the Pacific', () => {
  test('Japan is near the middle, Reset (0) returns there, and a click on New Zealand scores', async ({ page }) => {
    await startGame(page, { region: 'oceania', count: null, tries: 3, timer: false }, { seed: 3 });
    await page.evaluate(() => localStorage.setItem('geogame.v1.prefs', JSON.stringify({ v: 1, settings: { region: 'oceania', timer: false }, map: { projection: 'equal-earth', centre: 'pacific' } })));
    await page.reload();
    await page.waitForFunction(() => window.__geogame);
    expect((await page.evaluate(() => window.__geogame.view())).centre).toBe('pacific');
    const vw = page.viewportSize().width;
    const midX = async (id) => { const b = await countryEl(page, id).boundingBox(); return b.x + b.width / 2; };
    expect(Math.abs((await midX('JPN')) - vw / 2)).toBeLessThan(vw * 0.1);
    await page.mouse.move(vw / 2, 300);
    await page.mouse.wheel(0, -400);
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('0');
    await expect.poll(async () => Math.abs((await midX('JPN')) - vw / 2)).toBeLessThan(vw * 0.1);

    // Play Oceania, skipping until New Zealand is asked, then click it.
    await page.locator('#start-new').click(); // the reload left a saved game: New game, in the strip
    for (let i = 0; i < 40 && (await target(page)).id !== 'NZL'; i++) {
      await page.locator('#gp-skip').click();
      await page.locator('#gp-next').click();
    }
    expect((await target(page)).id).toBe('NZL');
    // Oceania reaches so far south that the dock covers part of New Zealand (the camera can't pan past the world's edge): scroll it into the free part.
    await page.mouse.move(vw / 2, 300);
    await page.mouse.wheel(0, 0);
    await expect(async () => { await page.keyboard.press('ArrowDown'); await clickCountry(page, 'NZL'); }).toPass({ timeout: 5000 });
    await expect(page.locator('#gp-counts')).toContainText('1 /');
  });

  test('every projection draws Russia and Fiji with no segment across the world, centred on the Pacific or Greenwich', async ({ page }) => {
    for (const projection of ['equal-earth', 'mercator', 'winkel-tripel']) {
      for (const centre of ['', 'pacific']) {
        await page.goto(`./?debug&projection=${projection}${centre ? `&centre=${centre}` : ''}`);
        await page.waitForFunction(() => window.__geogame);
        const longest = await page.evaluate(() => {
          const worst = (id) => {
            const d = document.querySelector(`#map .countries [data-id="${id}"]`).getAttribute('d');
            // Each piece (up to Z) on its own: a jump from one piece to the next is not a drawn segment.
            return Math.max(...d.split('Z').filter(Boolean).map((piece) => {
              const xs = [...piece.matchAll(/[ML]([-\d.]+) /g)].map((m) => Number(m[1]));
              return Math.max(0, ...xs.slice(1).map((x, i) => Math.abs(x - xs[i])));
            }));
          };
          const vb = document.getElementById('map').getAttribute('viewBox');
          return { rus: worst('RUS'), fji: worst('FJI'), vb };
        });
        expect(longest.rus, `${projection} ${centre} Russia`).toBeLessThan(300);
        expect(longest.fji, `${projection} ${centre} Fiji`).toBeLessThan(300);
      }
    }
  });
});
