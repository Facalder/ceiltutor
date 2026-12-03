import 'dotenv/config'
import { defineConfig, devices } from '@playwright/test'
import { z } from 'zod'

const playwrightEnvSchema = z.object({
  PLAYWRIGHT_BASE_URL: z.string().url('PLAYWRIGHT_BASE_URL wajib diisi dan valid di .env'),
  CI: z.string().optional()
})

const parsedEnv = playwrightEnvSchema.safeParse(process.env)
if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')
  throw new Error(`Invalid Playwright environment variables: ${details}`)
}

const isCi = Boolean(parsedEnv.data.CI)
const baseUrl = parsedEnv.data.PLAYWRIGHT_BASE_URL

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: isCi,
  retries: isCi ? 2 : 0,
  reporter: 'html',
  use: {
    baseURL: baseUrl,
    trace: 'on-first-retry'
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] }
    }
  ],
  webServer: {
    command: 'bun run dev',
    url: baseUrl,
    reuseExistingServer: !isCi
  }
})
