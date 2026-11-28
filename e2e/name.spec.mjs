import { test, expect, startGame, target, choices, clickCountry, countryEl } from './helpers.mjs';

const tries = (page) => page.locator('#gp-tries');
const message = (page) => page.locator('#gp-message');
// A European country that isn't the target, with the text to type for it.
const wrongOne = (t) => (t.id === 'DEU' ? { id: 'ITA', name: 'Italy' } : { id: 'DEU', name: 'Germany' });

test.describe('every level', () => {
  for (const level of ['easy', 'medium', 'hard']) {
    test(`${level}: the target is marked on the map and map clicks are ignored`, async ({ page }) => {
      await startGame(page, { mode: 'name', level });
      const t = await target(page);
      await expect(page.locator('#map [data-target]').first()).toHaveAttribute('data-id', t.id);
      await clickCountry(page, t.id); // the right country, but Name is answered in the panel
      await expect(countryEl(page, t.id)).not.toHaveAttribute('data-state', /^(correct|wrong|missed)$/);
      await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
    });
  }
});

test('Easy: four buttons, keys pick, a wrong button is disabled', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'easy' });
  const t = await target(page);
  const opts = await choices(page);
  expect(opts).toHaveLength(4);
  await expect(page.locator('#gp-easy button')).toHaveCount(4);
  const wrongIdx = opts.findIndex((c) => c.id !== t.id);
  await page.keyboard.press(String(wrongIdx + 1));
  await expect(page.locator('#gp-easy button').nth(wrongIdx)).toBeDisabled();
  await expect(message(page)).toContainText(`That's ${opts[wrongIdx].name}`);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await page.keyboard.press(String(opts.findIndex((c) => c.id === t.id) + 1));
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
  expect((await target(page)).id).not.toBe(t.id);
});

test('Medium: filter, Up/Down and Enter pick; tried rows are skipped', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'medium' });
  const t = await target(page);
  const w = wrongOne(t);
  await page.locator('#gp-filter').fill(w.name.slice(0, 4).toLowerCase());
  await expect(page.locator(`#gp-list li[data-id="${w.id}"]`)).toHaveAttribute('aria-selected', 'true');
  await page.locator('#gp-filter').press('Enter');
  await expect(message(page)).toContainText(`That's ${w.name}`);
  await expect(page.locator(`#gp-list li[data-id="${w.id}"]`)).toHaveAttribute('aria-disabled', 'true');
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  // Type the same letters again: the tried row is never the active one, and Down/Up never land on it.
  await page.locator('#gp-filter').fill('');
  await page.locator('#gp-filter').fill('a');
  const active = page.locator('#gp-list li[aria-selected="true"]');
  for (const key of ['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowDown']) {
    await expect(active).not.toHaveAttribute('data-id', w.id);
    await page.locator('#gp-filter').press(key);
  }
  await expect(active).not.toHaveAttribute('data-id', w.id);
  // Pick the right one with the keyboard.
  await page.locator('#gp-filter').fill(t.name);
  await expect(active).toHaveAttribute('data-id', t.id);
  await page.locator('#gp-filter').press('Enter');
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('Hard: a typo is accepted, unknown text and repeats cost nothing', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'hard' });
  const t = await target(page);
  const text = page.locator('#gp-text');
  await text.fill('Zzzzland');
  await text.press('Enter');
  await expect(message(page)).toHaveText('Not a country I know');
  await expect(tries(page)).toHaveAttribute('aria-label', '3 tries left');
  const w = wrongOne(t);
  const typo = w.id === 'DEU' ? 'Germny' : 'Itly';
  await text.fill(typo);
  await text.press('Enter');
  await expect(message(page)).toContainText(`That's ${w.name}`); // read as the real country, so it costs a try
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await text.fill(w.name);
  await text.press('Enter');
  await expect(message(page)).toHaveText(`You've tried ${w.name}`);
  await expect(tries(page)).toHaveAttribute('aria-label', '2 tries left');
  await text.fill(t.name);
  await page.getByRole('button', { name: 'Guess' }).click();
  await expect(countryEl(page, t.id)).toHaveAttribute('data-state', 'correct');
});

test('Name the country shows a first-letter hint on the last try', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'hard' });
  const t = await target(page);
  const text = page.locator('#gp-text');
  await expect(page.locator('#gp-hint')).toBeHidden();
  for (const name of ['Germany', 'Italy']) {
    if (name === t.name) continue;
    await text.fill(name);
    await text.press('Enter');
    if ((await tries(page).getAttribute('aria-label')) === '1 try left') break;
  }
  await expect(tries(page)).toHaveAttribute('aria-label', '1 try left');
  await expect(page.locator('#gp-hint')).toBeVisible();
});
