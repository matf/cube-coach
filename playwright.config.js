// Browser-Regressionstests (B01 bis B12) gegen einen lokalen statischen Server. Nur für Entwicklung und CI.
const { defineConfig } = require('@playwright/test');
const PORT = process.env.E2E_PORT || 8766;
const launch = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};
module.exports = defineConfig({
  testDir: './e2e',
  timeout: 60000,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never', outputFolder: 'e2e-report' }]] : 'list',
  outputDir: 'e2e-results',
  use: { baseURL: 'http://127.0.0.1:' + PORT, trace: 'retain-on-failure', screenshot: 'only-on-failure', launchOptions: launch },
  webServer: { command: 'python3 -m http.server ' + PORT + ' --bind 127.0.0.1', url: 'http://127.0.0.1:' + PORT + '/index.html', reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'desktop', use: { browserName: 'chromium', viewport: { width: 1200, height: 900 } } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' } }]
});
