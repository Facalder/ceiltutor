import { expect, test } from '@playwright/test'

const PROTECTED_STAFF_ROUTES = [
  '/dashboard',
  '/dashboard/lab-ops',
  '/dashboard/lab-ops/sessions',
  '/dashboard/lab-ops/access-logs',
  '/dashboard/lab-ops/students',
  '/dashboard/rater'
] as const

const PROTECTED_ADMIN_ROUTES = [
  '/dashboard/admin',
  '/dashboard/admin/users',
  '/dashboard/admin/users/import',
  '/dashboard/admin/problems',
  '/dashboard/admin/problems/new',
  '/dashboard/admin/configs',
  '/dashboard/admin/configs/policies/new',
  '/dashboard/admin/configs/bindings/new',
  '/dashboard/admin/prompts',
  '/dashboard/admin/prompts/new',
  '/dashboard/admin/llm',
  '/dashboard/admin/llm/new',
  '/dashboard/admin/consent',
  '/dashboard/admin/consent/new',
  '/dashboard/admin/tam',
  '/dashboard/admin/tam/new',
  '/dashboard/admin/consensus',
  '/dashboard/admin/exports',
  '/dashboard/admin/audit-logs',
  '/dashboard/admin/trash'
] as const

const LEGACY_REDIRECT_ROUTES = [
  '/admin',
  '/admin/users',
  '/lab-ops',
  '/lab-ops/sessions',
  '/rater'
] as const

const VIEWPORTS = [
  { width: 320, height: 720 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 }
] as const

test.describe('Dashboard & Staff SSR guard dan integritas rute', () => {
  test('mengarahkan semua rute dashboard staff/admin dan legacy tanpa sesi ke login tab staff tanpa error server', async ({
    page
  }) => {
    const consoleErrors: string[] = []
    const pageErrors: string[] = []

    page.on('console', (message) => {
      if (message.type() === 'error') {
        consoleErrors.push(message.text())
      }
    })
    page.on('pageerror', (error) => {
      pageErrors.push(error.message)
    })

    const rootResponse = await page.goto('/', { waitUntil: 'domcontentloaded' })
    expect(rootResponse?.status() ?? 0).toBeLessThan(500)
    await expect(page).toHaveURL(/\/login$/)

    for (const route of [
      ...PROTECTED_STAFF_ROUTES,
      ...PROTECTED_ADMIN_ROUTES,
      ...LEGACY_REDIRECT_ROUTES
    ]) {
      const response = await page.goto(route, { waitUntil: 'domcontentloaded' })
      expect(response?.status() ?? 0, `Status route ${route}`).toBeLessThan(500)
      await expect(page, `Redirect route ${route}`).toHaveURL(/\/login\?tab=staff/)
      await expect(page.getByRole('heading', { name: 'Masuk sebagai Staf' })).toBeVisible()
    }

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('menjaga halaman login hasil redirect dashboard bebas horizontal overflow pada lima viewport standar', async ({
    page
  }) => {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport)
      await page.goto('/dashboard/admin', { waitUntil: 'networkidle' })
      await expect(page).toHaveURL(/\/login\?tab=staff/)
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      )
      expect(hasOverflow).toBe(false)
    }
  })
})
