import { defineConfig, devices } from '@playwright/test';

const PORT = 8080;
const BASE = `http://localhost:${PORT}`;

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
    command: `node tools/serve.mjs ${PORT}`,
    url: BASE,
    reuseExistingServer: true,
  },
});
