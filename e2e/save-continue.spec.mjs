import { test, expect, backToTopics, play, startGame, openGame, chooseSettings, target, choices, injectSave, clickCountry, wrongNeighbour, answerCorrectly, loadCountries } from './helpers.mjs';

const LABELS = { find: 'Find:', name: 'Name:', 'flag-name': 'Whose flag?', 'flag-pick': 'Pick the flag:' };
const SAVED_TEXT = { find: 'Saved game: Countries · Find it', name: 'Saved game: Countries · Name it', 'flag-name': 'Saved game: Flags · Find it', 'flag-pick': 'Saved game: Flags · Pick it' };
const MODE_TITLES = { find: 'Find the country', name: 'Name the country', 'flag-name': 'Name the flag', 'flag-pick': 'Pick the flag' };

// One wrong answer in each mode, so a try is used and (where there are choices) one is marked.
const wrongAnswer = {
  find: async (page, t) => clickCountry(page, wrongNeighbour(t.id)),
  'flag-name': async (page, t) => clickCountry(page, wrongNeighbour(t.id)),
  name: async (page, t) => { // Easy: the first wrong button
    const wrong = (await choices(page)).find((c) => c.id !== t.id);
    await page.locator(`#gp-easy button[data-id="${wrong.id}"]`).click();
    return [wrong.id];
  },
  'flag-pick': async (page, t) => {
    const wrong = (await choices(page)).find((c) => c.id !== t.id);
    await page.locator(`#gp-flags button[data-id="${wrong.id}"]`).click();
    return [wrong.id];
  },
};

// What to change on the card before pressing Continue: a different tile (and difficulty where it has one).
const CHANGE = {
  find: { mode: 'flag-pick', level: 'hard' },
  name: { mode: 'flag-pick', level: 'hard' },
  'flag-name': { mode: 'find' },
  'flag-pick': { mode: 'name', level: 'easy' },
};

for (const [mode, level] of [['find'], ['name', 'easy'], ['flag-name'], ['flag-pick', 'hard']]) {
  test(`${MODE_TITLES[mode]}${level ? ` (${level})` : ''}: reload, change the card, Continue → same game`, async ({ page }) => {
    await startGame(page, { mode, level, tries: 4 });
    const t = await target(page);
    const marked = (await wrongAnswer[mode](page, t)) ?? [];
    await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left');
    const settingsBefore = await page.evaluate(() => window.__geogame.settings());
    const choicesBefore = (await choices(page))?.map((c) => c.id) ?? null;

    await page.reload();
    await page.waitForFunction(() => window.__geogame);
    await expect(page.locator('#start-saved')).toContainText(SAVED_TEXT[mode]);
    await chooseSettings(page, CHANGE[mode]); // applies to New game only
    await backToTopics(page);
    await page.getByRole('button', { name: 'Continue' }).click();

    await expect(page.locator('#gp-label')).toHaveText(LABELS[mode]);
    expect(await target(page)).toEqual(t);
    expect(await page.evaluate(() => window.__geogame.settings())).toBe(settingsBefore); // mode, level, region, tries
    await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left');
    expect((await choices(page))?.map((c) => c.id) ?? null).toEqual(choicesBefore);
    for (const id of marked) {
      await expect(page.locator(`#gp-flags button[data-id="${id}"], #gp-easy button[data-id="${id}"]`)).toBeDisabled();
    }
    if (mode === 'flag-pick') expect((await page.locator('#game-panel').boundingBox()).width).toBeGreaterThanOrEqual(400);
    if (mode === 'flag-name') await expect(page.locator('#gp-flag-question img')).toBeVisible();
  });
}

test('an M7-shaped save (no showFlags) continues with flags On', async ({ page }) => {
  await openGame(page);
  await injectSave(page, {
    settings: { mode: 'find', level: 'medium', maxTries: 3, timer: true, count: null, region: 'europe' },
    game: { order: ['FRA', 'DEU', 'ITA'], index: 0, misses: 3, phase: 'revealed', log: [['FRA', 'missed', 3]] },
  });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#gp-message')).toContainText('Here is France');
  await expect(page.locator('#gp-message img')).toHaveAttribute('alt', 'Flag of France');
});

test('a save with a bad mode falls back to a Find game', async ({ page }) => {
  await openGame(page);
  await injectSave(page, {
    settings: { mode: 'bogus', level: 'medium', maxTries: 3, timer: true, count: null, region: 'europe' },
    game: { order: ['FRA', 'DEU', 'ITA'], index: 0, misses: 0, phase: 'asking', log: [] },
  });
  await expect(page.locator('#start-saved')).toContainText('Saved game: Countries · Find it');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#gp-label')).toHaveText('Find:');
  await expect(page.locator('#gp-prompt')).toHaveText('France');
});

test('Continue keeps the region\'s choice pool: Easy choices stay in Western Africa', async ({ page }) => {
  const region = new Set(await (async () => {
    await openGame(page);
    return (await loadCountries(page)).filter((c) => c.subregion === 'Western Africa').map((c) => c.id);
  })());
  await chooseSettings(page, { mode: 'name', level: 'easy', region: 'western-africa', count: null, tries: 3, timer: false });
  await play(page);
  await answerCorrectly(page, { mode: 'name', level: 'easy' });
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await page.getByRole('button', { name: 'Continue' }).click();
  for (let i = 0; i < 4; i++) {
    const offered = (await choices(page)).map((c) => c.id);
    expect(offered.every((id) => region.has(id)), `question ${i}: ${offered}`).toBe(true);
    await answerCorrectly(page, { mode: 'name', level: 'easy' });
  }
});
