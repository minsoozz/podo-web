import { defineConfig } from '@playwright/test';

const apiBaseURL = process.env.E2E_API_BASE_URL ?? 'http://localhost:8080/api';
const normalizedApiBaseURL = apiBaseURL.endsWith('/') ? apiBaseURL : `${apiBaseURL}/`;

export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: {
    timeout: 5_000,
  },
  projects: [
    {
      name: 'chromium-desktop',
      use: {
        browserName: 'chromium',
        viewport: {
          height: 900,
          width: 1280,
        },
      },
    },
    {
      name: 'chromium-mobile',
      use: {
        browserName: 'chromium',
        hasTouch: true,
        isMobile: true,
        viewport: {
          height: 844,
          width: 390,
        },
      },
    },
    {
      name: 'firefox-desktop',
      use: {
        browserName: 'firefox',
        viewport: {
          height: 900,
          width: 1280,
        },
      },
    },
    {
      name: 'webkit-mobile',
      use: {
        browserName: 'webkit',
        hasTouch: true,
        isMobile: true,
        viewport: {
          height: 844,
          width: 390,
        },
      },
    },
  ],
  reporter: [['list']],
  use: {
    baseURL: normalizedApiBaseURL,
    extraHTTPHeaders: {
      Accept: 'application/json',
    },
  },
});
