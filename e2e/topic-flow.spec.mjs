// The second step: the setup dock (how to play, settings rows and their menus, Play), and getting back to the topics.
import { test, expect, openGame, openSetup, openRow, backToTopics, chooseSettings, play, startGame, showOption, optionRow, settingsLine } from './helpers.mjs';

const DOCK_MODES = {
  countries: ['find', 'name'],
  flags: ['flag-name', 'flag-pick', 'flag-match'],
  capitals: ['capital-find', 'capital-name'],
};
const rowValue = (page, key) => page.locator(`#setup-rows [data-row="${key}"] .row-value`);

test('a tile opens the dock with that topic\'s ways to play, short labels first', async ({ page }) => {
  await openGame(page);
  const labels = {
    countries: ['Find it on the map', 'Name it'],
    flags: ['Find it on the map', 'Pick it', 'Match them'],
    capitals: ['Find it on the map', 'Name it'],
  };
  for (const topic of Object.keys(DOCK_MODES)) {
    await openSetup(page, topic);
    await expect(page.locator('#start-overlay')).toBeHidden();
    await expect(page.locator('#setup-title')).toHaveText(topic[0].toUpperCase() + topic.slice(1));
    await expect(page.locator('#setup-modes .mode-opt strong')).toHaveText(labels[topic]);
    await expect(page.locator('#setup-modes input')).toHaveCount(DOCK_MODES[topic].length);
    await page.locator('#setup-back').click();
    await expect(page.locator('#start-overlay')).toBeVisible();
  }
});

test('‹ Topics and Esc go back; Esc first closes an open menu', async ({ page }) => {
  await openGame(page);
  await openSetup(page, 'flags');
  await page.keyboard.press('Escape');
  await expect(page.locator('#start-overlay')).toBeVisible();
  await expect(page.locator('#setup-dock')).toBeHidden();
  await openSetup(page, 'flags');
  await openRow(page, 'count');
  await page.keyboard.press('Escape');
  await expect(page.locator('#setup-menu')).toBeHidden();
  await expect(page.locator('#setup-dock')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#setup-dock')).toBeHidden();
  await openSetup(page, 'flags');
  await page.locator('#setup-back').click();
  await expect(page.locator('#start-overlay')).toBeVisible();
});

test('one menu at a time, and a click outside closes it', async ({ page }) => {
  await openGame(page);
  await openSetup(page, 'countries');
  await openRow(page, 'count');
  await expect(page.locator('#setup-menu')).toHaveAccessibleName('Countries');
  await page.locator('#setup-rows [data-row="maxTries"]').click();
  await expect(page.locator('#setup-menu')).toHaveAccessibleName('Tries');
  await expect(page.locator('#setup-menu')).toHaveCount(1);
  await expect(page.locator('#setup-rows [data-row="count"]')).toHaveAttribute('aria-expanded', 'false');
  await page.locator('#setup-title').click();
  await expect(page.locator('#setup-menu')).toBeHidden();
});

test('the last mode used in each topic is remembered (this session), and the topic you left is kept', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'flag-pick' });
  await backToTopics(page);
  await chooseSettings(page, { mode: 'capital-name' });
  await backToTopics(page);
  await openSetup(page, 'flags');
  await expect(page.locator('#opt-mode-flag-pick')).toBeChecked();
  await backToTopics(page);
  await openSetup(page, 'capitals');
  await expect(page.locator('#opt-mode-capital-name')).toBeChecked();
  await backToTopics(page);
  await openSetup(page, 'countries');
  await expect(page.locator('#opt-mode-find')).toBeChecked(); // never changed
});

test('arrow keys move between the ways to play', async ({ page }) => {
  await openGame(page);
  await openSetup(page, 'flags');
  await page.locator('#opt-mode-flag-name').focus();
  for (const m of ['flag-pick', 'flag-match']) {
    await page.keyboard.press('ArrowDown');
    await expect(page.locator(`#opt-mode-${m}`)).toBeChecked();
  }
});

// Which rows the dock has for each mode: today's rules (Level in the LEVEL_MODES, no countdown in Match, Flag hint in Find only).
const EXPECTED = {
  find: { level: false, help: true, flags: true, names: false, hint: true, countdown: true },
  name: { level: true, help: true, flags: true, names: false, hint: false, countdown: true },
  'flag-name': { level: false, help: true, flags: false, names: true, hint: false, countdown: true },
  'flag-pick': { level: true, help: true, flags: false, names: true, hint: false, countdown: true },
  'capital-name': { level: true, help: true, flags: true, names: true, hint: false, countdown: true },
  'capital-find': { level: false, help: true, flags: true, names: true, hint: false, countdown: true },
  'flag-match': { level: false, help: true, flags: false, names: true, hint: false, countdown: false },
};

test('rows and their options show only where today\'s rules allow', async ({ page }) => {
  await openGame(page);
  for (const [mode, e] of Object.entries(EXPECTED)) {
    await chooseSettings(page, { mode });
    const rows = await page.locator('#setup-rows [data-row]').evaluateAll((els) => els.map((x) => x.dataset.row));
    expect(rows, mode).toEqual(['region', 'count', 'maxTries', ...(e.level ? ['level'] : []), ...(mode === 'name' ? ['order'] : []), 'clock', 'help']); // Order: Name the country only (M21)
    await openRow(page, 'clock');
    await expect(optionRow(page, 'Timer'), mode).toBeVisible();
    await expect(optionRow(page, 'Time per country'), mode).toBeVisible({ visible: e.countdown });
    if (e.level) { await openRow(page, 'level'); await expect(optionRow(page, 'Difficulty')).toBeVisible(); }
    await openRow(page, 'help');
    await expect(optionRow(page, 'Flags beside answers'), mode).toBeVisible({ visible: e.flags });
    await expect(optionRow(page, 'Country names on map'), mode).toBeVisible({ visible: e.names });
    await expect(optionRow(page, 'Flag hint'), mode).toBeVisible({ visible: e.hint });
  }
});

test('the Level menu describes the choice', async ({ page }) => {
  await openGame(page);
  const cases = [['name', 'Pick from a list of all countries'], ['flag-pick', 'Pick from 4 look-alike flags'], ['capital-name', 'Pick from a list of all capitals']];
  for (const [mode, desc] of cases) {
    await chooseSettings(page, { mode });
    await openRow(page, 'level');
    await expect(page.locator('#setup-menu .opt-desc')).toHaveText(desc);
  }
});

test('the Clock and Help rows summarise what is on', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'find', timer: false, countdown: 0, showFlags: false, flagHint: false });
  await expect(rowValue(page, 'clock')).toHaveText('Off');
  await expect(rowValue(page, 'help')).toHaveText('Off');
  await chooseSettings(page, { timer: true });
  await expect(rowValue(page, 'clock')).toHaveText('Stopwatch');
  await chooseSettings(page, { timer: false, countdown: 20 });
  await expect(rowValue(page, 'clock')).toHaveText('20 s each');
  await chooseSettings(page, { timer: true });
  await expect(rowValue(page, 'clock')).toHaveText('Stopwatch · 20 s each');
  await chooseSettings(page, { showFlags: true, flagHint: true });
  await expect(rowValue(page, 'help')).toHaveText('Flags · Flag hint');
  await chooseSettings(page, { mode: 'capital-find', showNames: true, showFlags: true });
  await expect(rowValue(page, 'help')).toHaveText('Flags · Names');
});

test('the rows show the current values: region, count, tries, level', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'name', level: 'hard', region: 'europe', count: 20, tries: 5 });
  await expect(rowValue(page, 'region')).toHaveText('Europe');
  await expect(rowValue(page, 'count')).toHaveText('20');
  await expect(rowValue(page, 'maxTries')).toHaveText('5');
  await expect(rowValue(page, 'level')).toHaveText('Hard');
  await chooseSettings(page, { region: null, count: null });
  await expect(rowValue(page, 'region')).toHaveText('World');
  await expect(rowValue(page, 'count')).toHaveText(/^All \d+$/);
});

test('every option changes the game and its settings line', async ({ page }) => {
  await startGame(page, { mode: 'name', level: 'hard', region: 'western-africa', count: 10, tries: 2, timer: false, countdown: 30 });
  expect(await settingsLine(page)).toBe('Name the country (hard) · Western Africa: 10 of 16 countries · 2 tries · timer off · 30 s per country');
});

test('a reload keeps the choices; the dock opens on the remembered mode', async ({ page }) => {
  await openGame(page);
  await chooseSettings(page, { mode: 'name', level: 'hard', region: 'europe', count: 20, tries: 5, timer: false });
  await page.reload();
  await page.waitForFunction(() => window.__geogame);
  await openSetup(page, 'countries');
  await expect(page.locator('#opt-mode-name')).toBeChecked();
  await expect(rowValue(page, 'level')).toHaveText('Hard');
  await expect(rowValue(page, 'region')).toHaveText('Europe');
  await expect(rowValue(page, 'maxTries')).toHaveText('5');
  await showOption(page, 'Timer');
  await expect(optionRow(page, 'Timer').locator('input:checked')).toHaveValue('off');
});

test('the dock and its open menu fit inside 1280 × 720 in every mode', async ({ page }) => {
  await openGame(page);
  for (const mode of Object.keys(EXPECTED)) {
    await chooseSettings(page, { mode });
    await openRow(page, 'help');
    for (const sel of ['#setup-dock', '#setup-menu']) {
      const box = await page.locator(sel).boundingBox();
      expect(box.y, `${mode} ${sel} top`).toBeGreaterThanOrEqual(0);
      expect(box.x, `${mode} ${sel} left`).toBeGreaterThanOrEqual(0);
      expect(box.y + box.height, `${mode} ${sel} bottom`).toBeLessThanOrEqual(720);
      expect(box.x + box.width, `${mode} ${sel} right`).toBeLessThanOrEqual(1280);
    }
    await page.keyboard.press('Escape');
  }
});

test('Projection and Centre are only in the map popover, and still work', async ({ page }) => {
  await openGame(page);
  await openSetup(page, 'countries');
  await expect(page.locator('#setup-dock .map-select, #setup-dock select#opt-projection')).toHaveCount(0);
  await expect(page.locator('#setup-dock').getByText('Centre on')).toHaveCount(0);
  await page.locator('#map-btn').click();
  await expect(page.locator('#map-popover .map-select')).toHaveCount(3); // Map, Centre on and Background (terrain)
  await page.locator('#map-popover .map-select').first().selectOption('mercator');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('geogame.v1.prefs')).map.projection)).toBe('mercator');
  await expect(page.locator('#map .countries [data-id]').first()).toBeAttached();
});

test('Play starts the game and closes the dock; Practise is hidden without a record', async ({ page }) => {
  await openGame(page);
  await openSetup(page, 'countries');
  await expect(page.locator('#start-practice')).toBeHidden();
  await play(page);
  await expect(page.locator('#setup-dock')).toBeHidden();
  await expect(page.locator('#start-overlay')).toBeHidden();
});
