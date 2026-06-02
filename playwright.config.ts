import { defineConfig } from '@playwright/test'

// E2E прогоняются только из ./e2e (иначе Playwright подхватил бы юнит-тесты Vitest из src).
export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  reporter: 'line',
  timeout: 60_000,
  use: { trace: 'off' },
})
