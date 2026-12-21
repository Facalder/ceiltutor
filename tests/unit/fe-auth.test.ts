import { afterEach, describe, expect, it, vi } from 'vitest'
import { clampFinite, parseHexRgb } from '@/components/ui/grain-gradient-webgl'
import {
  activateStudentPin,
  getCurrentAuthSession,
  loginStaff,
  loginStudent,
  logoutAuthSession
} from '@/features/auth/api/auth.api'
import { resolvePostAuthPath } from '@/features/auth/hooks/use-auth'
import { apiClient } from '@/lib/axios'
import { makeQueryClient } from '@/lib/query-client'
import { ApiClientError } from '@/shared/api-error'
import { studentActivatePinSchema } from '@/shared/auth'

function mockPublicEnv() {
  process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
  process.env.NEXT_PUBLIC_API_BASE_URL = '/api/v1'
  process.env.NEXT_PUBLIC_API_TIMEOUT_MS = '25000'
  process.env.NEXT_PUBLIC_QUERY_STALE_TIME_MS = '30000'
  process.env.NEXT_PUBLIC_QUERY_RETRY_COUNT = '1'
  process.env.NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH = '4000'
}

describe('fe-auth helpers & api', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('mengonversi hex 3-digit dan 6-digit serta fallback saat tidak valid', () => {
    expect(parseHexRgb('#fff', '#000000')).toEqual([1, 1, 1])
    expect(parseHexRgb('#146ef5', '#000000').map((v) => Number(v.toFixed(3)))).toEqual([
      0.078, 0.431, 0.961
    ])
    expect(parseHexRgb('bukan-hex', '#00ff00')).toEqual([0, 1, 0])
  })

  it('membatasi nilai numerik grain gradient ke rentang aman', () => {
    expect(clampFinite(Number.NaN, 0, 2, 0.55)).toBe(0.55)
    expect(clampFinite(-5, 0, 2, 0.55)).toBe(0)
    expect(clampFinite(9, 0, 2, 0.55)).toBe(2)
    expect(clampFinite(1.2, 0, 2, 0.55)).toBe(1.2)
  })

  it('menjalankan onUnauthorized untuk 401 meski suppressGlobalErrorToast aktif', () => {
    mockPublicEnv()
    const onError = vi.fn()
    const onUnauthorized = vi.fn()
    const queryClient = makeQueryClient({ onError, onUnauthorized })
    const mutationCacheError = queryClient.getMutationCache().config.onError
    const queryCacheError = queryClient.getQueryCache().config.onError
    const error = new ApiClientError({
      code: 'UNAUTHORIZED',
      message: 'Kredensial tidak valid',
      status: 401
    })

    mutationCacheError?.(
      error,
      undefined,
      undefined,
      { meta: { suppressGlobalErrorToast: true } } as never,
      undefined as never
    )
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
    expect(onError).not.toHaveBeenCalled()

    queryCacheError?.(error, { meta: { suppressGlobalErrorToast: true } } as never)
    expect(onUnauthorized).toHaveBeenCalledTimes(2)
    expect(onError).not.toHaveBeenCalled()

    mutationCacheError?.(error, undefined, undefined, { meta: {} } as never, undefined as never)
    expect(onUnauthorized).toHaveBeenCalledTimes(3)
    expect(onError).toHaveBeenCalledWith(error, queryClient)
    expect(onError).toHaveBeenCalledTimes(1)

    queryCacheError?.(error, { meta: {} } as never)
    expect(onUnauthorized).toHaveBeenCalledTimes(4)
    expect(onError).toHaveBeenCalledTimes(2)
    expect(onError).toHaveBeenLastCalledWith(error, queryClient)
  })

  it('memanggil endpoint auth melalui apiClient dan membuka envelope sukses', async () => {
    const sampleSession = {
      user: {
        id: 'u1',
        name: 'Peserta Uji',
        email: 'peserta@example.com',
        role: 'student' as const,
        nim: '2201020045'
      },
      session: {
        id: 's1',
        labSessionId: 'ls1',
        expiresAt: '2026-12-18T10:00:00.000Z',
        lastSeenAt: '2026-12-18T00:00:00.000Z'
      }
    }

    const postSpy = vi
      .spyOn(apiClient, 'post')
      .mockResolvedValue({ data: { success: true, data: sampleSession } } as never)
    const getSpy = vi
      .spyOn(apiClient, 'get')
      .mockResolvedValue({ data: { success: true, data: sampleSession } } as never)

    await expect(
      loginStudent({ nim: '2201020045', otp: '123456', pin: '654321' })
    ).resolves.toEqual(sampleSession)
    expect(postSpy).toHaveBeenCalledWith('/auth/student/login', {
      nim: '2201020045',
      otp: '123456',
      pin: '654321'
    })

    await expect(
      activateStudentPin({
        nim: '2201020045',
        otp: '123456',
        pin: '654321',
        confirmPin: '654321'
      })
    ).resolves.toEqual(sampleSession)
    expect(postSpy).toHaveBeenCalledWith('/auth/student/activate-pin', expect.any(Object))

    await expect(
      loginStaff({ email: 'staf@ceiltutor.ac.id', password: 'password123' })
    ).resolves.toEqual(sampleSession)
    expect(postSpy).toHaveBeenCalledWith('/auth/staff/login', {
      email: 'staf@ceiltutor.ac.id',
      password: 'password123'
    })

    await expect(getCurrentAuthSession()).resolves.toEqual(sampleSession)
    expect(getSpy).toHaveBeenCalledWith('/auth/me')

    postSpy.mockResolvedValueOnce({
      data: { success: true, data: { loggedOut: true } }
    } as never)
    await expect(logoutAuthSession()).resolves.toEqual({ loggedOut: true })
    expect(postSpy).toHaveBeenCalledWith('/auth/logout')
  })

  it('melempar ApiClientError saat respons API mengembalikan success: false', async () => {
    vi.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: {
        success: false,
        error: { code: 'UNAUTHORIZED', message: 'Sesi berakhir' },
        meta: { requestId: 'req-1' }
      }
    } as never)

    await expect(getCurrentAuthSession()).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
      message: 'Sesi berakhir',
      requestId: 'req-1'
    })
  })

  it('memvalidasi Buat PIN Baru dan Konfirmasi PIN secara konsisten tanpa mismatch prematur', () => {
    const shortPin = studentActivatePinSchema.safeParse({
      nim: '2201020045',
      otp: '482910',
      pin: '123',
      confirmPin: '123456'
    })
    expect(shortPin.success).toBe(false)
    if (!shortPin.success) {
      expect(shortPin.error.issues).toEqual([
        expect.objectContaining({
          path: ['pin'],
          message: 'PIN baru harus terdiri dari 6 digit angka'
        })
      ])
    }

    const shortConfirm = studentActivatePinSchema.safeParse({
      nim: '2201020045',
      otp: '482910',
      pin: '123456',
      confirmPin: '123'
    })
    expect(shortConfirm.success).toBe(false)
    if (!shortConfirm.success) {
      expect(shortConfirm.error.issues).toEqual([
        expect.objectContaining({
          path: ['confirmPin'],
          message: 'Konfirmasi PIN harus terdiri dari 6 digit angka'
        })
      ])
    }

    const mismatched = studentActivatePinSchema.safeParse({
      nim: '2201020045',
      otp: '482910',
      pin: '123456',
      confirmPin: '654321'
    })
    expect(mismatched.success).toBe(false)
    if (!mismatched.success) {
      expect(mismatched.error.issues).toEqual([
        expect.objectContaining({
          path: ['confirmPin'],
          message: 'Konfirmasi PIN harus sama dengan PIN baru'
        })
      ])
    }
  })

  it('resolves post-auth paths safely per role and rejects invalid next targets', () => {
    expect(resolvePostAuthPath('admin')).toBe('/dashboard/admin')
    expect(resolvePostAuthPath('moderator')).toBe('/dashboard/lab-ops')
    expect(resolvePostAuthPath('student')).toBe('/lab/consent')

    expect(resolvePostAuthPath('admin', '/dashboard/admin/users?page=2')).toBe(
      '/dashboard/admin/users?page=2'
    )
    expect(resolvePostAuthPath('moderator', '/dashboard/admin/users')).toBe('/dashboard/lab-ops')
    expect(resolvePostAuthPath('student', '//evil.example/lab/consent')).toBe('/lab/consent')
  })
})
