import { test, expect, openGame, chooseSettings } from './helpers.mjs';

const MODES = [
  { id: 'find', title: 'Find the country', intro: 'Click each country as its name appears. 3 tries each.', summary: /^Options: Find the country · All \d+ countries · 3 tries · timer on$/ },
  { id: 'name', title: 'Name the country', intro: 'Name each highlighted country. 3 tries each.', summary: /^Options: Name the country \(medium\) · All \d+ countries/ },
  { id: 'flag-name', title: 'Name the flag', intro: 'Click the country that has each flag. 3 tries each.', summary: /^Options: Name the flag · All \d+ countries/ },
  { id: 'flag-pick', title: 'Pick the flag', intro: 'Pick the flag of each highlighted country. 3 tries each.', summary: /^Options: Pick the flag \(medium\) · All \d+ countries/ },
  { id: 'capital-name', title: 'Name the capital', intro: 'Name the capital of each highlighted country. 3 tries each.', summary: /^Options: Name the capital \(medium\) · All \d+ countries/ },
  { id: 'capital-find', title: 'Find the capital', intro: 'Click the country whose capital is named. 3 tries each.', summary: /^Options: Find the capital · All \d+ countries · 3 tries · timer on$/ },
  { id: 'flag-match', title: 'Match the flags', intro: 'Drag each flag onto its country, or tap a flag and then the map. 3 tries each.', summary: /^Options: Match the flags · All \d+ countries · 3 tries · timer on$/ },
];

test('page loads with the start card visible', async ({ page }) => {
  await openGame(page);
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play' })).toBeVisible();
});

test('seven mode tiles sit in a 2 × 4 grid, the last one centred', async ({ page }) => {
  await openGame(page);
  const boxes = [];
  for (const m of MODES) boxes.push(await page.locator('#start-modes label.tile', { has: page.locator(`#opt-mode-${m.id}`) }).boundingBox());
  expect(boxes).toHaveLength(7);
  for (const row of [0, 2, 4]) {
    expect(Math.abs(boxes[row].y - boxes[row + 1].y)).toBeLessThan(2); // two to a row
    expect(boxes[row + 1].x).toBeGreaterThan(boxes[row].x + boxes[row].width - 2);
    if (row) {
      expect(boxes[row].y).toBeGreaterThan(boxes[row - 2].y + boxes[row - 2].height - 2); // rows stack
      expect(Math.abs(boxes[row].x - boxes[row - 2].x)).toBeLessThan(2);
    }
  }
  const last = boxes[6], card = await page.locator('#start-overlay .card').boundingBox();
  expect(last.y).toBeGreaterThan(boxes[4].y + boxes[4].height - 2);
  expect(Math.abs(last.x + last.width / 2 - (card.x + card.width / 2))).toBeLessThan(3); // centred on the card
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

test('Difficulty shows for Name, Pick the flag and Name the capital (with its description); Flags beside answers for Find, Name and the capital modes; Country names on map for the flag and capital modes', async ({ page }) => {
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
    'capital-name': { level: true, flags: true, names: true, desc: 'Pick from a list of all capitals' },
    'capital-find': { level: false, flags: true, names: true },
    'flag-match': { level: false, flags: false, names: true, countdown: false },
  };
  const countdown = page.locator('#opt-groups fieldset', { has: page.getByText('Time per country', { exact: true }) });
  for (const m of MODES) {
    await chooseSettings(page, { mode: m.id });
    const e = expected[m.id];
    await expect(difficulty).toBeVisible({ visible: e.level });
    await expect(countdown).toBeVisible({ visible: e.countdown !== false }); // Match the flags has no countdown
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
