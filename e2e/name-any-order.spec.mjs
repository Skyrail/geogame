import { test, expect, openGame, chooseSettings, openRow, startGame, target, choices, settingsLine, clickCountry, clickCountryBox, clickOcean, countryPoint, countryEl, gameIds, viewBox, selectCountry, countryNames } from './helpers.mjs';

// M21: Name the country, "You pick": click any country still to do, then name it.
const tries = (page) => page.locator('#gp-tries');
const message = (page) => page.locator('#gp-message');
const start = (page, settings = {}) => startGame(page, { mode: 'name', anyOrder: true, ...settings });
// The game's countries and their names, in a stable (A–Z by id) order.
// `click` is the ones a real click can reach (a microstate or an island can be off screen or under a map button).
async function setup(page) {
  const ids = (await gameIds(page)).sort();
  const click = [];
  for (const id of ids) { try { await countryPoint(page, id); click.push(id); } catch { /* covered or off screen */ } }
  expect(click.length).toBeGreaterThanOrEqual(6);
  return { ids, click, names: await countryNames(page) };
}
// Selects through the debug hook, unless it is already the selected one.
async function select(page, id) {
  if ((await target(page))?.id !== id) expect(await selectCountry(page, id)).toBe(true);
}
// Answers `id` correctly at the current level (the selection must already be `id`).
async function answer(page, level, id, names) {
  if (level === 'easy') await page.locator(`#gp-easy button[data-id="${id}"]`).click();
  else if (level === 'medium') await page.locator(`#gp-list li[data-id="${id}"]`).click();
  else { await page.locator('#gp-text').fill(names[id]); await page.locator('#gp-text').press('Enter'); }
}

test('the Order row is Name the country\'s only; Off by default; remembered; no Time per country', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'name' });
  await expect(page.locator('#setup-rows [data-row="order"] .row-value')).toHaveText('Game picks');
  await chooseSettings(page, { anyOrder: true });
  await expect(page.locator('#setup-rows [data-row="order"] .row-value')).toHaveText('You pick');
  await openRow(page, 'order');
  await expect(page.locator('#setup-menu')).toContainText('Click any country, then name it');
  await openRow(page, 'clock');
  await expect(page.locator('#setup-menu')).toContainText('Timer');
  await expect(page.locator('#setup-menu')).not.toContainText('Time per country');
  await page.keyboard.press('Escape');
  await chooseSettings(page, { mode: 'find' });
  await expect(page.locator('#setup-rows [data-row="order"]')).toHaveCount(0);
  await expect(page.locator('#setup-rows [data-row="clock"] .row-value')).not.toContainText('each');
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await chooseSettings(page, { mode: 'name' });
  await expect(page.locator('#setup-rows [data-row="order"] .row-value')).toHaveText('You pick'); // remembered
});

test('at the start nothing is selected: the prompt asks for a click, controls rest, the rest of the region is greyed', async ({ page }) => {
  await start(page, { level: 'medium' });
  expect(await target(page)).toBeNull();
  await expect(page.locator('#gp-prompt')).toHaveText('Click a country to name it');
  await expect(page.locator('#gp-answer')).toBeHidden();
  await expect(page.locator('#gp-skip')).toBeDisabled();
  await expect(page.locator('#map [data-target]')).toHaveCount(0);
  expect(await settingsLine(page)).toBe('Name the country (medium) · Europe: 10 of 49 countries · 3 tries · timer off · any order');
  const ids = await gameIds(page);
  expect(ids).toHaveLength(10);
  await expect(page.locator('#map .world:first-of-type .countries [data-outside]').first()).toBeAttached();
  // Greyed countries and the sea do nothing.
  const greyed = await page.evaluate(() => [...document.querySelectorAll('#map .world:first-of-type .countries [data-outside]')].map((e) => e.dataset.id));
  await clickCountryBox(page, greyed.includes('FRA') ? 'FRA' : greyed[0]);
  expect(await target(page)).toBeNull();
  await clickOcean(page);
  expect(await target(page)).toBeNull();
});

test('Medium: a click selects, the camera does not move, the list holds only what is left, a correct answer clears the selection', async ({ page }) => {
  await start(page, { level: 'medium' });
  const { ids, names } = await setup(page);
  const before = await viewBox(page);
  await clickCountry(page, ids[0]);
  expect((await target(page)).id).toBe(ids[0]);
  await expect(page.locator(`#map [data-target]`).first()).toHaveAttribute('data-id', ids[0]);
  await expect(page.locator('#gp-answer')).toBeVisible();
  await expect(page.locator('#gp-skip')).toBeEnabled();
  expect(await viewBox(page)).toEqual(before);
  await expect(page.locator('#gp-list li:not([hidden])')).toHaveCount(10);
  await expect(page.locator('#gp-list li').first()).toBeAttached();
  expect(await page.locator('#gp-list li').allTextContents()).toEqual(ids.map((id) => names[id]).sort((a, b) => a.localeCompare(b)));
  await page.locator(`#gp-list li[data-id="${ids[0]}"]`).click();
  await expect(countryEl(page, ids[0])).toHaveAttribute('data-state', 'correct');
  expect(await target(page)).toBeNull();
  await expect(page.locator('#gp-prompt')).toHaveText('Click a country to name it');
  await expect(page.locator('#gp-counts')).toContainText('1 / 10 found');
  await clickCountry(page, ids[0]); // done: nothing
  expect(await target(page)).toBeNull();
  await clickCountry(page, ids[1]);
  await expect(page.locator('#gp-list li')).toHaveCount(9); // narrowed
  await expect(page.locator(`#gp-list li[data-id="${ids[0]}"]`)).toHaveCount(0);
  expect(await viewBox(page)).toEqual(before);
});

test('switching the selection is free and each country keeps its own tries', async ({ page }) => {
  await start(page, { level: 'medium' });
  const { ids, click, names } = await setup(page);
  const w = ids.find((x) => x !== click[0] && x !== click[2]);
  await clickCountry(page, click[0]);
  await page.locator(`#gp-list li[data-id="${w}"]`).click(); // a wrong one for click[0]
  await expect(message(page)).toContainText(`That's ${names[w]}`);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await select(page, click[2]);
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await expect(page.locator('#gp-list li.tried')).toHaveCount(0);
  await select(page, click[0]);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await expect(page.locator(`#gp-list li[data-id="${w}"]`)).toHaveClass(/tried/);
});

test('Easy: up to 4 buttons from what is left; the last country has one button', async ({ page }) => {
  await start(page, { level: 'easy', count: 10 });
  const { ids, names } = await setup(page);
  await clickCountry(page, ids[0]);
  const first = await choices(page);
  expect(first).toHaveLength(4);
  expect(first.map((c) => c.id)).toContain(ids[0]);
  expect(first.every((c) => ids.includes(c.id))).toBe(true);
  await expect(page.locator('#gp-easy button')).toHaveCount(4);
  for (const id of ids.slice(0, 9)) { await select(page, id); await answer(page, 'easy', id, names); }
  expect(await selectCountry(page, ids[9])).toBe(true);
  await expect(page.locator('#gp-easy button')).toHaveCount(1);
  await expect(page.locator('#gp-easy button')).toHaveAttribute('data-id', ids[9]);
  await page.locator('#gp-easy button').click();
  await expect(page.locator('#end-panel')).toBeVisible();
  await expect(page.locator('#ep-settings')).toContainText('any order');
});

test('Hard: typing a country that is already named says so and costs nothing', async ({ page }) => {
  await start(page, { level: 'hard' });
  const { ids, names } = await setup(page);
  await selectCountry(page, ids[0]);
  await answer(page, 'hard', ids[0], names);
  await expect(countryEl(page, ids[0])).toHaveAttribute('data-state', 'correct');
  await clickCountry(page, ids[1]);
  await page.locator('#gp-text').fill(names[ids[0]]);
  await page.locator('#gp-text').press('Enter');
  await expect(message(page)).toHaveText('Already named');
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  await page.locator('#gp-text').fill('Nowhereland');
  await page.locator('#gp-text').press('Enter');
  await expect(message(page)).toHaveText('Not a country I know');
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
});

test('out of tries resolves the country at once: red, no Next, nothing selected, no camera move', async ({ page }) => {
  await start(page, { level: 'medium', tries: 1 });
  const { ids, names } = await setup(page);
  await clickCountry(page, ids[0]);
  const before = await viewBox(page);
  await page.locator(`#gp-list li[data-id="${ids[1]}"]`).click();
  await expect(countryEl(page, ids[0])).toHaveAttribute('data-state', 'missed');
  await expect(message(page)).toContainText(`It's ${names[ids[0]]}`);
  await expect(page.locator('#gp-next')).toBeHidden();
  expect(await target(page)).toBeNull();
  await expect(page.locator('#gp-counts')).toContainText('1 missed');
  expect(await viewBox(page)).toEqual(before);
});

test('Skip gives up the selected country and is off with no selection', async ({ page }) => {
  await start(page, { level: 'hard' });
  const { ids } = await setup(page);
  await expect(page.locator('#gp-skip')).toBeDisabled();
  await clickCountry(page, ids[3]);
  await page.locator('#gp-skip').click();
  await expect(countryEl(page, ids[3])).toHaveAttribute('data-state', 'missed');
  await expect(page.locator('#gp-next')).toBeHidden();
  expect(await target(page)).toBeNull();
  await expect(page.locator('#gp-skip')).toBeDisabled();
});

test('Continue after a reload keeps the selection, its tries and the other countries\' tries', async ({ page }) => {
  await start(page, { level: 'medium' });
  const { ids, click } = await setup(page);
  const [a, b, c] = click;
  const [w1, w2] = ids.filter((x) => ![a, b, c].includes(x));
  await clickCountry(page, a);
  await page.locator(`#gp-list li[data-id="${w1}"]`).click(); // wrong for a
  await select(page, b);
  await page.locator(`#gp-list li[data-id="${w1}"]`).click(); // wrong for b
  await page.locator(`#gp-list li[data-id="${w2}"]`).click(); // wrong again for b
  await select(page, c);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await page.getByRole('button', { name: 'Continue' }).click();
  expect((await target(page)).id).toBe(c);
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  expect(await settingsLine(page)).toContain('any order');
  expect(await gameIds(page)).toHaveLength(10);
  await select(page, b);
  await expect(tries(page)).toHaveAttribute('aria-label', '1 try left');
  await expect(page.locator(`#gp-list li[data-id="${w1}"]`)).toHaveClass(/tried/);
  await select(page, a);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
});

test('finishing records its own best, apart from the in-order one; a missed country can be reviewed', async ({ page }) => {
  await start(page, { level: 'medium', count: 10 });
  const { ids, names } = await setup(page);
  await selectCountry(page, ids[0]);
  await page.locator('#gp-skip').click(); // missed
  for (const id of ids.slice(1)) { await select(page, id); await answer(page, 'medium', id, names); }
  await expect(page.locator('#end-panel')).toBeVisible();
  await expect(page.locator('#ep-settings')).toHaveText('Name the country (medium) · Europe: 10 of 49 countries · 3 tries · timer off · any order');
  await expect(page.locator('#ep-lists')).toContainText(names[ids[0]]);
  const keys = await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('geogame.v1.stats')).bests));
  expect(keys).toEqual(['name|medium|europe|all|3|ao'.replace('all', '10')]);
  await page.locator('#ep-review').click(); // review the one missed country
  await expect(page.locator('#game-panel')).toBeVisible();
  expect(await settingsLine(page)).toBe('Review · Name the country (medium) · Europe: 1 country · 3 tries · timer off · any order');
  expect(await target(page)).toBeNull();
  await clickCountry(page, ids[0]);
  await page.locator(`#gp-list li[data-id="${ids[0]}"]`).click();
  await expect(page.locator('#end-panel')).toBeVisible();
});
