import { expect, test } from '@playwright/test'

const VIEWPORTS = [
  { name: 'mobile-320', width: 320, height: 568, expectShowcase: false },
  { name: 'mobile-390', width: 390, height: 844, expectShowcase: false },
  { name: 'tablet-768', width: 768, height: 1024, expectShowcase: false },
  { name: 'laptop-1024', width: 1024, height: 768, expectShowcase: true },
  { name: 'desktop-1440', width: 1440, height: 900, expectShowcase: true }
] as const

test.describe('halaman /login dua kolom', () => {
  for (const vp of VIEWPORTS) {
    test(`merender tanpa overflow pada viewport ${vp.name}`, async ({ page }) => {
      const pageErrors: string[] = []
      page.on('pageerror', (err) => pageErrors.push(err.message))

      await page.setViewportSize({ width: vp.width, height: vp.height })
      const response = await page.goto('/login')
      expect(response?.status()).toBe(200)
      expect(response?.headers()['cache-control']).toContain('no-store')

      await expect(page.getByRole('heading', { name: 'Aktivasi PIN Peserta' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Mahasiswa Lab' })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Staf / Peneliti' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Aktifkan PIN dan Masuk' })).toBeVisible()

      const showcase = page.locator('aside')
      if (vp.expectShowcase) {
        await expect(showcase).toBeVisible()
        await expect(showcase.locator('[data-slot="grain-gradient"] canvas')).toBeVisible()
        await expect(showcase.getByText('sum_positive.go')).toBeVisible()
      } else {
        await expect(showcase).toBeHidden()
      }

      const bodyText = await page.locator('main').innerText()
      expect(bodyText).not.toMatch(/\b(HC[0-3]|treatment|control|extractedEvidence)\b/)
      expect(bodyText).not.toContain('Platform eksperimen terkendali tutor debugging Go & Java.')
      await expect(page.getByRole('link', { name: 'Syarat dan Ketentuan' })).toBeVisible()

      const layoutMetrics = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth
      }))
      expect(layoutMetrics.scrollWidth).toBeLessThanOrEqual(layoutMetrics.innerWidth)
      expect(pageErrors).toEqual([])
    })
  }

  test('mendukung alur tab, aktivasi PIN, toggle masker OTP, tema, dan error 403/409', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await page.goto('/login')

    await page.getByLabel('NIM Peserta').fill('2201020045')
    await page.getByLabel('OTP Gerbang Lab').fill('482910')

    const nimBox = await page.getByLabel('NIM Peserta').boundingBox()
    const otpFieldBox = await page.getByLabel('OTP Gerbang Lab').boundingBox()
    const otpGroups = page.locator('[data-slot="input-otp-group"]')
    const otpGroupBox = await otpGroups.first().boundingBox()
    const confirmOtpGroupBox = await otpGroups.nth(1).boundingBox()
    const expectedWidth = (otpFieldBox?.x ?? 0) + (otpFieldBox?.width ?? 0) - (nimBox?.x ?? 0)
    expect(Math.abs((otpGroupBox?.x ?? 0) - (nimBox?.x ?? 0))).toBeLessThanOrEqual(2)
    expect(Math.abs((otpGroupBox?.width ?? 0) - expectedWidth)).toBeLessThanOrEqual(2)
    expect(Math.abs((otpGroupBox?.height ?? 0) - (nimBox?.height ?? 0))).toBeLessThanOrEqual(1)
    expect(
      Math.abs((confirmOtpGroupBox?.height ?? 0) - (otpGroupBox?.height ?? 0))
    ).toBeLessThanOrEqual(1)

    await expect(page.getByText('Buat PIN Baru (6 Digit)')).toBeVisible()
    await expect(page.getByText('Konfirmasi PIN (6 Digit)')).toBeVisible()

    const pinInput = page.locator('#pin')
    await expect(pinInput).toHaveAttribute('data-masked', 'true')
    await pinInput.fill('123456')

    await page.getByRole('button', { name: 'Tampilkan PIN' }).first().click()
    await expect(pinInput).not.toHaveAttribute('data-masked', 'true')
    await page.getByRole('button', { name: 'Sembunyikan PIN' }).first().click()
    await expect(pinInput).toHaveAttribute('data-masked', 'true')

    await page.locator('#confirmPin').fill('654321')
    await expect(page.getByText('Konfirmasi PIN harus sama dengan PIN baru')).toBeVisible()
    await page.locator('#confirmPin').fill('123456')
    await expect(page.getByText('Konfirmasi PIN harus sama dengan PIN baru')).toHaveCount(0)

    await page.route('**/api/v1/auth/student/activate-pin', async (route) => {
      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: {
            code: 'CONFLICT',
            message:
              'PIN pribadi sudah aktif. Gunakan login normal atau hubungi moderator untuk reset PIN.'
          },
          meta: { requestId: 'req-e2e-activate-409' }
        })
      })
    })

    await page.getByRole('button', { name: 'Aktifkan PIN dan Masuk' }).click()
    await expect(page.locator('[data-slot="alert"]')).toContainText('sudah aktif')
    await expect(page.locator('[data-slot="alert"]')).not.toContainText('req-e2e-activate-409')
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0)

    await page
      .locator('[data-slot="alert"]')
      .getByRole('button', { name: 'Masuk dengan PIN' })
      .click()
    await expect(page.getByRole('heading', { name: 'Masuk ke CeilTutor' })).toBeVisible()
    await expect(page.getByLabel('NIM Peserta')).toHaveValue('2201020045')
    await expect(page.getByLabel('OTP Gerbang Lab')).toHaveValue('482910')
    await expect(page.locator('#confirmPin')).toHaveCount(0)

    await page.route('**/api/v1/auth/student/login', async (route) => {
      await route.fulfill({
        status: 403,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: {
            code: 'FORBIDDEN',
            message: 'PIN pribadi belum diaktivasi. Silakan aktivasi PIN terlebih dahulu.'
          },
          meta: { requestId: 'req-e2e-403' }
        })
      })
    })

    await page.getByRole('button', { name: 'Masuk Sesi Lab' }).click()
    await expect(page.locator('[data-slot="alert"]')).toContainText('belum diaktivasi')
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0)

    await page.route('**/api/v1/auth/student/login', async (route) => {
      await route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: {
            code: 'CONFLICT',
            message:
              'Akun Anda masih memiliki sesi aktif di perangkat lain. Hubungi moderator untuk melepas kunci sesi.'
          },
          meta: { requestId: 'req-e2e-409' }
        })
      })
    })

    await page.getByRole('button', { name: 'Masuk Sesi Lab' }).click()
    await expect(page.locator('[data-slot="alert"]')).toContainText('sesi aktif di perangkat lain')
    await expect(page.locator('[data-slot="alert"]')).not.toContainText('req-e2e-409')
    await expect(page.locator('[data-slot="alert"]')).not.toContainText('Referensi:')
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0)

    await page.route('**/api/v1/auth/student/login', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Terjadi kesalahan internal server'
          },
          meta: { requestId: '100b13e8-1659-4619-9b26-6a93ca269fa0' }
        })
      })
    })

    await page.getByRole('button', { name: 'Masuk Sesi Lab' }).click()
    await expect(page.locator('[data-slot="alert"]')).toContainText('kendala teknis')
    await expect(page.locator('[data-slot="alert"]')).toContainText(
      'Referensi: 100b13e8-1659-4619-9b26-6a93ca269fa0'
    )
    await expect(page.locator('[data-slot="toast"]')).toHaveCount(0)

    await page.getByRole('button', { name: 'Aktivasi PIN Pertama Kali' }).click()
    await expect(page.getByRole('heading', { name: 'Aktivasi PIN Peserta' })).toBeVisible()
    await expect(page.getByLabel('NIM Peserta')).toHaveValue('2201020045')
    await expect(page.getByLabel('OTP Gerbang Lab')).toHaveValue('482910')
    await expect(page.locator('#confirmPin')).toBeVisible()

    const tabIndicator = page.locator('[data-slot="tabs-indicator"]')
    await expect(tabIndicator).toBeVisible()
    const initialIndicatorBox = await tabIndicator.boundingBox()

    await page.getByRole('tab', { name: 'Staf / Peneliti' }).click()
    await expect(page.getByRole('heading', { name: 'Masuk sebagai Staf' })).toBeVisible()
    await expect(page.getByLabel('Email Staf')).toBeVisible()
    await expect(page.getByLabel('Kata Sandi', { exact: true })).toBeVisible()

    await expect
      .poll(async () => (await tabIndicator.boundingBox())?.x ?? 0)
      .toBeGreaterThan((initialIndicatorBox?.x ?? 0) + 20)

    await page.keyboard.press('Tab')
    await expect(page.locator(':focus')).toBeVisible()

    const html = page.locator('html')
    const themeToggle = page.getByRole('button', { name: 'Ubah tema tampilan' })
    const startedDark = await html.evaluate((el) => el.classList.contains('dark'))
    await themeToggle.click()
    if (startedDark) {
      await expect(html).not.toHaveClass(/\bdark\b/)
    } else {
      await expect(html).toHaveClass(/\bdark\b/)
    }
    await expect
      .poll(() =>
        html.evaluate((el) => ({
          vt: el.hasAttribute('data-theme-vt'),
          fallback: el.hasAttribute('data-theme-transition'),
          iconVt: (el.querySelector('[data-slot="theme-toggle"] span') as HTMLElement | null)?.style
            .viewTransitionName
        }))
      )
      .toEqual({ vt: false, fallback: false, iconVt: '' })

    await themeToggle.click()
    if (startedDark) {
      await expect(html).toHaveClass(/\bdark\b/)
    } else {
      await expect(html).not.toHaveClass(/\bdark\b/)
    }

    const storageState = await page.evaluate(() => ({
      localKeys: Object.keys(window.localStorage),
      sessionKeys: Object.keys(window.sessionStorage)
    }))
    expect(storageState.localKeys.filter((key) => key !== 'theme')).toEqual([])
    expect(storageState.sessionKeys).toEqual([])

    await page.getByRole('link', { name: 'Syarat dan Ketentuan' }).click()
    await expect(page).toHaveURL(/\/terms$/)
    await expect(
      page.getByRole('heading', { name: 'Syarat dan Ketentuan Penggunaan CeilTutor' })
    ).toBeVisible()
    const termsText = await page.locator('main').innerText()
    expect(termsText).not.toMatch(/\b(HC[0-3]|treatment|control|extractedEvidence)\b/)
  })

  test('mempertahankan tab staf, mode login siswa, dan notifikasi saat sesi berakhir', async ({
    page
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 })

    await page.goto('/login?tab=staff&reason=expired&next=%2Fdashboard%2Fadmin%2Fusers')
    await expect(page.getByRole('heading', { name: 'Masuk sebagai Staf' })).toBeVisible()
    await expect(page.locator('[data-slot="alert"]')).toContainText('Sesi Anda telah berakhir')
    await expect(page.getByLabel('Email Staf')).toBeVisible()

    await page.goto('/login?tab=student&mode=login&reason=expired')
    await expect(page.getByRole('heading', { name: 'Masuk ke CeilTutor' })).toBeVisible()
    await expect(page.locator('[data-slot="alert"]')).toContainText('Sesi Anda telah berakhir')
    await expect(page.getByRole('button', { name: 'Masuk Sesi Lab' })).toBeVisible()
    await expect(page.locator('#confirmPin')).toHaveCount(0)
  })
})
