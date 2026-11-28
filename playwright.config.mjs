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
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 720 } } }],
  webServer: {
    command: `node tools/serve.mjs ${PORT}`,
    url: BASE,
    reuseExistingServer: true,
  },
});
