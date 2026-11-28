// M16: the ?debug panel shows the version: 'dev' from source, the build's version.txt from dist/ (npm run e2e:dist).
import { readFileSync } from 'node:fs';
import { test, expect, openGame } from './helpers.mjs';

test('the debug panel shows the version', async ({ page }) => {
  const expected = process.env.E2E_DIST ? readFileSync(new URL('../dist/version.txt', import.meta.url), 'utf8').trim() : 'dev';
  await openGame(page);
  await expect(page.locator('.debug-panel [data-f="version"]')).toHaveText(expected);
});
