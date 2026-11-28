import { test, expect, startGame, target, countryEl, clickCountry, answerWrongly, answerCorrectly, playRound } from './helpers.mjs';

const OPTS = { mode: 'capital-find' };
const dots = (page, state) => page.locator(`#map .capital-dot${state ? `[data-state="${state}"]` : ''}`);

test('the prompt is the target\'s capital, labelled Capital:', async ({ page }) => {
  await startGame(page, OPTS);
  const t = await target(page);
  expect(t.capital).toBeTruthy();
  await expect(page.locator('#gp-label')).toHaveText('Capital:');
  await expect(page.locator('#gp-prompt')).toHaveText(t.capital);
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/^Find the capital · Europe: 10 of \d+ countries · 3 tries · timer off$/);
});

test('a correct click turns the country green, says ✓ and shows the capital\'s dot', async ({ page }) => {
  await startGame(page, OPTS);
  const t = await target(page);
  await expect(dots(page)).toHaveCount(0); // never before the answer
  await clickCountry(page, t.id);
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
  await expect(page.locator('#gp-message')).toContainText(`✓ ${t.name}`);
  await expect(dots(page, 'correct')).toHaveCount(3); // the three world copies
  const dot = await dots(page).first().boundingBox();
  const box = await countryEl(page, t.id).boundingBox();
  expect(dot.x + dot.width / 2).toBeGreaterThanOrEqual(box.x - 2); // the dot is on its own country
  expect(dot.x + dot.width / 2).toBeLessThanOrEqual(box.x + box.width + 2);
});

test('a wrong click says how far out and shows no dot', async ({ page }) => {
  await startGame(page, OPTS);
  const t = await target(page);
  await answerWrongly(page, OPTS, t, []);
  await expect(page.locator('#gp-message')).toContainText('km out');
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '2 tries left');
  await expect(dots(page)).toHaveCount(0);
});

test('out of tries reveals the country in red with its dot; the dot is gone on Next', async ({ page }) => {
  await startGame(page, OPTS);
  const t = await target(page);
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await answerWrongly(page, OPTS, t, seen);
    seen.push(...(await page.evaluate(() => [...document.querySelectorAll('#map .countries [data-state="wrong"]')].map((e) => e.dataset.id))));
  }
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'missed');
  await expect(page.locator('#gp-message')).toHaveText(`It's ${t.name}`);
  await expect(dots(page, 'missed')).toHaveCount(3);
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(dots(page)).toHaveCount(0);
  expect((await target(page)).id).not.toBe(t.id);
});

test('country-name labels are on by default', async ({ page }) => {
  await startGame(page, OPTS);
  await expect(page.locator('#map .labels text:visible').first()).toBeVisible();
});

test('with Country names on map Off the map is blank', async ({ page }) => {
  await startGame(page, { ...OPTS, showNames: false });
  await expect(page.locator('#map .labels text:visible')).toHaveCount(0);
  const t = await target(page);
  await clickCountry(page, t.id);
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('Continue after a reload resumes the game, including a revealed country\'s dot', async ({ page }) => {
  await startGame(page, OPTS);
  const t = await target(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(dots(page, 'missed')).toHaveCount(3);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Game in progress (Find the capital)');
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await target(page)).toEqual(t);
  await expect(page.locator('#gp-prompt')).toHaveText(t.capital);
  await expect(dots(page, 'missed')).toHaveCount(3);
});

test('a review of a missed country asks it again, with Review in the settings line', async ({ page }) => {
  await startGame(page, OPTS);
  const g = await playRound(page, OPTS, 10, (i) => (i === 2 ? 'miss' : 'ok'));
  await expect(page.locator('#ep-review')).toHaveText('Review 1 country');
  await page.locator('#ep-review').click();
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Review · Find the capital · Europe: 1 country · 3 tries · timer off');
  const t = await target(page);
  expect(t.id).toBe(g.missed[0]);
  await expect(page.locator('#gp-prompt')).toHaveText(t.capital);
  await answerCorrectly(page, OPTS);
  await expect(page.locator('#ep-title')).toHaveText('Review done!');
});
