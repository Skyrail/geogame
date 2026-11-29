import { test, expect, backToTopics, openSetup, startGame, openGame, target, choices, injectSave, injectStats, freshRound, countryEl, playRound, answerCorrectly, answerWrongly } from './helpers.mjs';

const dots = (page, state) => page.locator(`#map .capital-dot${state ? `[data-state="${state}"]` : ''}`);
const easy = { mode: 'capital-name', level: 'easy' };
const medium = { mode: 'capital-name', level: 'medium' };
const hard = { mode: 'capital-name', level: 'hard' };

// Starts a Hard game of a chosen order by injecting a save (Europe, 3 tries) and pressing Continue.
async function hardGameOf(page, order, extra = {}) {
  await openGame(page);
  await injectSave(page, { settings: { mode: 'capital-name', level: 'hard', maxTries: 3, timer: false, count: null, region: 'europe', ...extra }, game: { ...freshRound(order), tried: [] } });
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.locator('#gp-hard')).toBeVisible();
}
const type = async (page, text) => { await page.locator('#gp-text').fill(text); await page.locator('#gp-text').press('Enter'); };

test('Easy: four capital buttons, one right; keys 1-4 pick; the same seed gives the same choices', async ({ page, browser }) => {
  await startGame(page, easy);
  const t = await target(page);
  const options = await choices(page);
  expect(options).toHaveLength(4);
  expect(options.find((c) => c.id === t.id).name).toBe(t.capital);
  await expect(page.locator('#gp-easy button')).toHaveText(options.map((c) => new RegExp(c.name)));
  await expect(page.locator('#gp-label')).toHaveText('Capital?');
  const again = await (await browser.newContext()).newPage();
  await startGame(again, easy);
  expect(await choices(again)).toEqual(options); // same seed, same choices
  await again.context().close();
  const index = options.findIndex((c) => c.id === t.id);
  await page.keyboard.press(String(index + 1));
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('Medium: the list shows capitals and the filter finds Kuwait City by "kuw"', async ({ page }) => {
  await startGame(page, { ...medium, region: null });
  await expect(page.locator('#gp-list li')).toHaveCount(198);
  await page.locator('#gp-filter').fill('kuw');
  await expect(page.locator('#gp-list li:visible')).toHaveText(['Kuwait City']);
  await page.locator('#gp-filter').fill('zzzz');
  await expect(page.locator('#gp-empty')).toHaveText('No capital matches');
});

test('Hard: accepts an also name and a typo, costs nothing for unknown text or a repeat, charges a wrong capital', async ({ page }) => {
  await hardGameOf(page, ['NLD', 'BEL', 'FRA']);
  await expect(page.locator('#gp-text')).toHaveAttribute('placeholder', 'Type the capital');
  await type(page, 'the hague'); // Amsterdam is primary, The Hague also counts
  await expect(countryEl(page, 'NLD')).toHaveAttribute('data-state', 'correct');
  await expect(page.locator('#gp-message')).toContainText('✓ Amsterdam');
  await type(page, 'Brusels'); // one typo
  await expect(countryEl(page, 'BEL')).toHaveAttribute('data-state', 'correct');
  await type(page, 'Atlantis');
  await expect(page.locator('#gp-message')).toHaveText('Not a capital I know');
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '3 tries left');
  await expect(page.locator('#gp-text')).toHaveValue('Atlantis'); // stays in the box
  await type(page, 'Warsaw');
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '2 tries left');
  await expect(page.locator('#gp-message')).toContainText(/^That's Warsaw, the capital of Poland, [\d,]+ km away/);
  await expect(countryEl(page, 'POL')).toHaveAttribute('data-state', 'wrong'); // the other country flashes red
  await type(page, 'warsaw');
  await expect(page.locator('#gp-message')).toHaveText("You've tried Warsaw");
  await expect(page.locator('#gp-tries')).toHaveAttribute('aria-label', '2 tries left');
  await expect(dots(page, 'correct')).toHaveCount(3); // the dot of the last correct answer (Belgium)
  await type(page, 'Paris');
  await expect(countryEl(page, 'FRA')).toHaveAttribute('data-state', 'correct');
});

test('the dot appears only after the answer, in green when correct and red when revealed, and goes on Next', async ({ page }) => {
  await startGame(page, easy);
  await expect(dots(page)).toHaveCount(0); // never before the answer
  const t = await target(page);
  await page.getByRole('button', { name: 'Skip' }).click();
  await expect(dots(page, 'missed')).toHaveCount(3);
  await expect(page.locator('#gp-message')).toHaveText(`It's ${t.capital}`);
  await page.getByRole('button', { name: 'Next →' }).click();
  await expect(dots(page)).toHaveCount(0);
  await answerCorrectly(page, easy);
  await expect(dots(page, 'correct')).toHaveCount(3);
});

test('the hint on the last try is "Starts with" the capital\'s first letter', async ({ page }) => {
  await startGame(page, easy);
  const t = await target(page);
  const wrong = (await choices(page)).filter((c) => c.id !== t.id);
  for (const c of wrong.slice(0, 2)) await page.locator(`#gp-easy button[data-id="${c.id}"]`).click();
  await expect(page.locator('#gp-hint')).toHaveText(`Hint: Starts with ${t.capital[0].toUpperCase()}`);
});

test('labels follow Country names on map: on by default (the target\'s own too), none when Off', async ({ page }) => {
  await startGame(page, easy);
  await expect(page.locator('#map .labels text:visible').first()).toBeVisible();
  const t = await target(page);
  await expect(page.locator(`#map .labels text[data-id="${t.id}"]`).first()).toBeVisible();
});

test('labels are gone with Country names on map Off', async ({ page }) => {
  await startGame(page, { ...easy, showNames: false });
  await expect(page.locator('#map .labels text:visible')).toHaveCount(0);
});

test('save and Continue mid-game resumes the same choices and tried capitals', async ({ page }) => {
  await startGame(page, easy);
  const t = await target(page);
  await answerWrongly(page, easy, t, []);
  const before = await choices(page);
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#start-saved')).toContainText('Saved game: Capitals · Name it');
  await page.getByRole('button', { name: 'Continue' }).click();
  expect(await target(page)).toEqual(t);
  expect(await choices(page)).toEqual(before);
  await expect(page.locator('#gp-easy button:disabled')).toHaveCount(1);
});

test('end screen lists Country · Capital; a click flies to the country and shows its dot; a review and Stats work', async ({ page }) => {
  await startGame(page, easy);
  const g = await playRound(page, easy, 10, (i) => (i === 0 ? 'miss' : 'ok'));
  const missed = page.locator('#ep-lists section').first();
  const [id] = g.missed;
  await expect(missed.locator(`button[data-id="${id}"]`)).toHaveText(/^.+ · .+$/);
  await missed.locator(`button[data-id="${id}"]`).click();
  await expect(countryEl(page, id)).toHaveAttribute('data-highlight', '');
  await expect(dots(page, 'missed')).toHaveCount(3);
  await page.locator('#ep-review').click();
  expect(await page.evaluate(() => window.__geogame.settings())).toBe('Review · Name the capital (easy) · Europe: 1 country · 3 tries · timer off');
  expect((await target(page)).id).toBe(id);
  await answerCorrectly(page, easy);
  await expect(page.locator('#ep-title')).toHaveText('Review done!');
  // Stats: the missed country is listed by its capital
  await page.getByRole('button', { name: 'Play again' }).click();
  await backToTopics(page);
  await page.locator('#start-stats').click();
  await page.locator('#stats-mode').selectOption('capital-name');
  const t = await page.locator('#stats-missed li').first().textContent();
  expect(t).toContain('missed 1 of 2');
  expect(t).not.toMatch(/Albania|France|Germany/); // a capital name, not the country's
});

test('practice of this mode asks the weakest capitals', async ({ page }) => {
  await injectStats(page, { countries: { 'capital-name': { FRA: [3, 2, 0], DEU: [4, 1, 0] } } });
  await openGame(page);
  await openSetup(page, 'capitals');
  await page.locator('#setup-modes label.mode-opt', { has: page.locator('#opt-mode-capital-name') }).click();
  await page.locator('#start-practice').click();
  expect(await page.evaluate(() => window.__geogame.settings())).toMatch(/^Practice · Name the capital \(medium\) · 2 countries/);
  expect(['FRA', 'DEU']).toContain((await target(page)).id);
});
