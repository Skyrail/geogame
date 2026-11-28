import { test, expect, startGame, target, choices, countryEl, clickCountry, answerCorrectly } from './helpers.mjs';

// Review round (M10). Europe, 10 countries, 3 tries, timer off (the helpers' defaults).
const MODE_TITLES = { find: 'Find the country', name: 'Name the country', 'flag-name': 'Name the flag', 'flag-pick': 'Pick the flag' };
const SETTINGS = { find: {}, name: { level: 'easy' }, 'flag-name': {}, 'flag-pick': { level: 'easy' } };

const EUROPEAN = ['DEU', 'FRA', 'ITA', 'ESP', 'POL', 'ROU', 'GRC', 'PRT', 'AUT', 'SWE', 'NOR', 'UKR'];
const review = (page) => page.locator('#ep-review');
const listFor = (page, heading) => page.locator('#ep-lists section', { has: page.locator('h3', { hasText: heading }) });
const ids = (section) => section.locator('button').evaluateAll((bs) => bs.map((b) => b.dataset.id));

// One wrong answer, whatever the mode. `seen` = ids to avoid clicking on the map (answered countries ignore clicks).
async function answerWrongly(page, { mode }, t, seen) {
  if (mode === 'find' || mode === 'flag-name') {
    // The camera may be zoomed on a revealed country, so take the first European country that can actually be clicked.
    for (const id of EUROPEAN.filter((c) => c !== t.id && !seen.includes(c))) {
      try { return await clickCountry(page, id); } catch { /* off screen: try the next */ }
    }
    throw new Error('no clickable wrong country');
  }
  const wrong = (await choices(page)).find((c) => c.id !== t.id);
  await page.locator(`#gp-easy button[data-id="${wrong.id}"], #gp-flags button[data-id="${wrong.id}"]`).click();
}

// Plays the questions of the current game. `plan(i, target)` → 'ok' | 'miss' (skipped) | 'shaky' (a wrong try, then right).
// Returns the ids asked, missed and shaky. Ends when the end panel is up.
async function playRound(page, opts, count, plan = () => 'ok') {
  const out = { asked: [], missed: [], shaky: [] };
  for (let i = 0; i < count; i++) {
    const t = await target(page);
    const action = plan(i, t);
    out.asked.push(t.id);
    if (action === 'miss') {
      out.missed.push(t.id);
      await page.getByRole('button', { name: 'Skip' }).click();
      await page.getByRole('button', { name: 'Next →' }).click();
    } else {
      if (action === 'shaky') {
        out.shaky.push(t.id);
        await answerWrongly(page, opts, t, out.asked);
      }
      // After a skip the camera is still flying back, so a country may not be clickable for a moment.
      await expect(() => answerCorrectly(page, opts)).toPass();
    }
  }
  await expect(page.locator('#end-panel')).toBeVisible();
  return out;
}

// A 10-country game with the first question missed and the second answered after a wrong try.
async function gameWithMissAndShaky(page, opts) {
  await startGame(page, { mode: opts.mode, level: opts.level, tries: opts.tries });
  return playRound(page, opts, 10, (i) => (i === 0 ? 'miss' : i === 1 ? 'shaky' : 'ok'));
}

test('end screen: Review 2 countries, with the missed and shaky lists', async ({ page }) => {
  const g = await gameWithMissAndShaky(page, { mode: 'find' });
  await expect(page.locator('#ep-title')).toHaveText('All done!');
  await expect(review(page)).toHaveText('Review 2 countries');
  await expect(listFor(page, 'Missed')).toContainText('Missed (1)');
  expect(await ids(listFor(page, 'Missed'))).toEqual(g.missed);
  await expect(listFor(page, 'Took more than one try')).toContainText('(1)');
  expect(await ids(listFor(page, 'Took more than one try'))).toEqual(g.shaky);
});

test('a review asks only those countries, with the game\'s settings and region', async ({ page }) => {
  const g = await gameWithMissAndShaky(page, { mode: 'find' });
  await review(page).click();
  await expect(page.locator('#end-panel')).toBeHidden();
  await expect(page.locator('#game-panel')).toBeVisible();
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Review · Find the country · Europe: 2 countries · 3 tries · timer off');
  await expect(countryEl(page, 'TUR')).toHaveAttribute('data-outside', '');
  const asked = [(await target(page)).id];
  await answerCorrectly(page, { mode: 'find' });
  asked.push((await target(page)).id);
  expect([...asked].sort()).toEqual([...g.missed, ...g.shaky].sort());
});

test('Review again after a miss, then a clean review says "All cleared!"', async ({ page }) => {
  const opts = { mode: 'find' };
  const g = await gameWithMissAndShaky(page, opts);
  await review(page).click();
  const first = await playRound(page, opts, 2, (i) => (i === 0 ? 'miss' : 'ok'));
  await expect(page.locator('#ep-title')).toHaveText('Review done!');
  await expect(review(page)).toHaveText('Review again (1 country)');
  expect(await ids(listFor(page, 'Missed'))).toEqual(first.missed);
  expect(g.asked).toEqual(expect.arrayContaining(first.missed));
  expect(await page.locator('#ep-settings').textContent()).toBe('Review · Find the country · Europe: 2 countries · 3 tries · timer off');

  await review(page).click();
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Review 2 · Find the country · Europe: 1 country · 3 tries · timer off');
  expect((await target(page)).id).toBe(first.missed[0]);
  await playRound(page, opts, 1);
  await expect(page.locator('#ep-title')).toHaveText('Review done!');
  await expect(listFor(page, 'Missed')).toContainText('None. All cleared!');
  await expect(review(page)).toBeHidden();
});

test('a reload mid-review: the card says review and Continue resumes it', async ({ page }) => {
  const g = await gameWithMissAndShaky(page, { mode: 'find' });
  await review(page).click();
  const t = await target(page);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Game in progress (Find the country, review): 0 / 2 found');
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/^Review · Find the country · Europe: 2 countries/);
  expect(await target(page)).toEqual(t);
  expect([...g.missed, ...g.shaky]).toContain(t.id);
});

test('a perfect game has no Review button', async ({ page }) => {
  await startGame(page, { mode: 'find' });
  await playRound(page, { mode: 'find' }, 10);
  await expect(review(page)).toBeHidden();
  await expect(listFor(page, 'Missed')).toContainText('None. Perfect game!');
  await expect(listFor(page, 'Took more than one try')).toContainText('(0)');
});

test('a 1-try game has no "Took more than one try" list', async ({ page }) => {
  await startGame(page, { mode: 'find', tries: 1 });
  await playRound(page, { mode: 'find' }, 10, (i) => (i === 0 ? 'miss' : 'ok'));
  await expect(page.locator('#ep-lists h3', { hasText: 'Took more than one try' })).toHaveCount(0);
  await expect(review(page)).toHaveText('Review 1 country');
});

for (const mode of ['find', 'name', 'flag-name', 'flag-pick']) {
  test(`${MODE_TITLES[mode]}: a review of one miss`, async ({ page }) => {
    const opts = { mode, ...SETTINGS[mode] };
    await startGame(page, opts);
    const g = await playRound(page, opts, 10, (i) => (i === 3 ? 'miss' : 'ok'));
    await expect(review(page)).toHaveText('Review 1 country');
    await review(page).click();
    const level = opts.level ? ` (${opts.level})` : '';
    expect(await page.evaluate(() => window.__geogame.settings())).toBe(`Review · ${MODE_TITLES[mode]}${level} · Europe: 1 country · 3 tries · timer off`);
    const t = await target(page);
    expect(t.id).toBe(g.missed[0]);
    if (opts.level === 'easy') {
      // Distractors still come from the region, so a 1-country review keeps 4 choices.
      const options = await choices(page);
      expect(options).toHaveLength(4);
      expect(options.map((c) => c.id)).toContain(t.id);
    }
    await answerCorrectly(page, opts);
    await expect(page.locator('#ep-title')).toHaveText('Review done!');
    await expect(review(page)).toBeHidden();
  });
}
