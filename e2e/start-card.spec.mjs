import { test, expect, openGame, chooseSettings } from './helpers.mjs';

const MODES = [
  { id: 'find', title: 'Find the country', intro: 'Click each country as its name appears. 3 tries each.', summary: /^Options: Find the country · All \d+ countries · 3 tries · timer on$/ },
  { id: 'name', title: 'Name the country', intro: 'Name each highlighted country. 3 tries each.', summary: /^Options: Name the country \(medium\) · All \d+ countries/ },
  { id: 'flag-name', title: 'Name the flag', intro: 'Click the country that has each flag. 3 tries each.', summary: /^Options: Name the flag · All \d+ countries/ },
  { id: 'flag-pick', title: 'Pick the flag', intro: 'Pick the flag of each highlighted country. 3 tries each.', summary: /^Options: Pick the flag \(medium\) · All \d+ countries/ },
];

test('page loads with the start card visible', async ({ page }) => {
  await openGame(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('four mode tiles sit in a 2 × 2 grid', async ({ page }) => {
  await openGame(page);
  const boxes = [];
  for (const m of MODES) boxes.push(await page.locator('#start-modes label.tile', { has: page.locator(`#opt-mode-${m.id}`) }).boundingBox());
  expect(Math.abs(boxes[0].y - boxes[1].y)).toBeLessThan(2);
  expect(Math.abs(boxes[2].y - boxes[3].y)).toBeLessThan(2);
  expect(boxes[2].y).toBeGreaterThan(boxes[0].y + boxes[0].height - 2);
  expect(Math.abs(boxes[0].x - boxes[2].x)).toBeLessThan(2);
  expect(boxes[1].x).toBeGreaterThan(boxes[0].x + boxes[0].width - 2);
});

test('arrow keys move the selection; the selected tile sets the title, intro and Options summary', async ({ page }) => {
  await openGame(page);
  await page.locator('#opt-mode-find').focus();
  for (const [i, m] of MODES.entries()) {
    if (i > 0) await page.keyboard.press('ArrowRight');
    await expect(page.locator(`#opt-mode-${m.id}`)).toBeChecked();
    await expect(page.locator('#start-title')).toHaveText(m.title);
    await expect(page.locator('#start-intro')).toHaveText(m.intro);
    await expect(page.locator('#opt-summary')).toHaveText(m.summary);
  }
});

test('Difficulty shows for Name and Pick the flag (with its description); Flags beside answers only for Find and Name; Country names on map only for the flag modes', async ({ page }) => {
  await openGame(page);
  const difficulty = page.locator('#opt-groups fieldset', { has: page.getByText('Difficulty', { exact: true }) });
  const flags = page.locator('#opt-groups fieldset', { has: page.getByText('Flags beside answers', { exact: true }) });
  const names = page.locator('#opt-groups fieldset', { has: page.getByText('Country names on map', { exact: true }) });
  const desc = page.locator('#opt-groups .opt-desc');
  const expected = {
    find: { level: false, flags: true, names: false },
    name: { level: true, flags: true, names: false, desc: 'Pick from a list of all countries' },
    'flag-name': { level: false, flags: false, names: true },
    'flag-pick': { level: true, flags: false, names: true, desc: 'Pick from 4 look-alike flags' },
  };
  for (const m of MODES) {
    await chooseSettings(page, { mode: m.id });
    const e = expected[m.id];
    await expect(difficulty).toBeVisible({ visible: e.level });
    await expect(flags).toBeVisible({ visible: e.flags });
    await expect(names).toBeVisible({ visible: e.names });
    if (e.desc) await expect(desc).toHaveText(e.desc);
  }
});

test('with Options expanded the card fits inside 1280 × 720', async ({ page }) => {
  await openGame(page);
  for (const m of MODES) {
    await chooseSettings(page, { mode: m.id });
    await expect(page.locator('#start-options')).toHaveJSProperty('open', true);
    const box = await page.locator('#start-overlay .card').boundingBox();
    expect(box.y, `${m.id} top`).toBeGreaterThanOrEqual(0);
    expect(box.x, `${m.id} left`).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, `${m.id} bottom`).toBeLessThanOrEqual(720);
    expect(box.x + box.width, `${m.id} right`).toBeLessThanOrEqual(1280);
  }
});

test('a reload keeps the choices', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'name', level: 'hard', region: 'europe', count: 20, tries: 5, timer: false });
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await expect(page.locator('#opt-mode-name')).toBeChecked();
  await expect(page.locator('#start-title')).toHaveText('Name the country');
  await expect(page.locator('#opt-summary')).toHaveText(/^Options: Name the country \(hard\) · Europe: 20 of \d+ countries · 5 tries · timer off$/);
  await page.locator('#opt-summary').click();
  await expect(page.locator('#opt-region')).toHaveValue('europe');
});
