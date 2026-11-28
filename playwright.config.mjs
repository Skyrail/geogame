import { defineConfig, devices } from '@playwright/test';

// E2E_DIST=1 (npm run e2e:dist): run the suite against the built dist/, served under /geogame/ like GitHub Pages,
// on its own port so it never reuses the dev server on 8080. Build first (npm run build).
const DIST = Boolean(process.env.E2E_DIST);
const PORT = DIST ? 8081 : 8080;
const BASE = DIST ? `http://localhost:${PORT}/geogame/` : `http://localhost:${PORT}`;

export default defineConfig({
  testDir: 'e2e',
  testMatch: '*.spec.mjs',
  retries: 0,
  fullyParallel: true,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: BASE,
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'reduce', // fly-to jumps straight to the target, so specs never wait on animation
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'chromium', testIgnore: /touch-.*\.spec\.mjs/, use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } },
    // M15: touch emulation (a phone profile: touch events, mobile viewport). Specs may override the viewport for landscape or a tablet.
    { name: 'touch', testMatch: /touch-.*\.spec\.mjs/, use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: DIST ? `node tools/serve.mjs ${PORT} --root dist --base /geogame/` : `node tools/serve.mjs ${PORT}`,
    url: BASE,
    reuseExistingServer: !DIST,
  },
});
