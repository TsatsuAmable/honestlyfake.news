import { defineConfig } from '@playwright/test';

const address = 'http://127.0.0.1:4173';
const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;

export default defineConfig({
  testDir: './tests/browser',
  forbidOnly: !!process.env.CI,
  workers: 2,
  reporter: 'list',
  use: {
    baseURL: address,
    browserName: 'chromium',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    ...[320, 390].map(width => ({
      name: 'phone-' + width,
      use: { viewport: { width, height: 780 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
    })),
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4173',
    url: address,
    reuseExistingServer: false,
  },
});
