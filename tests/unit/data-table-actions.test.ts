import { AxiosError } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import {
  hasAnyRowAction,
  hasRowDeleteAction,
  hasRowEditAction,
  hasRowViewAction,
  isSafeNavigationHref,
  resolveActionPresentation,
  resolveBulkActions,
  resolveMoreActions
} from '@/components/ui/table/data-table-features'
import { listUsers } from '@/features/admin-dashboard/api/admin-users.api'
import { apiClient } from '@/lib/axios'
import { makeQueryClient } from '@/lib/query-client'
import { toContainsIlikePattern } from '@/server/db/pagination'
import { normalizeApiError } from '@/shared/api-error'

describe('data-table action helpers', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })
  it('detects available row actions accurately', () => {
    expect(hasAnyRowAction(undefined)).toBe(false)
    expect(hasRowEditAction(undefined)).toBe(false)
    expect(hasRowDeleteAction(undefined)).toBe(false)
    expect(hasRowViewAction(undefined)).toBe(false)

    expect(hasAnyRowAction({ onView: () => undefined })).toBe(false)
    expect(hasRowViewAction({ onView: () => undefined })).toBe(true)
    expect(hasAnyRowAction({ onEdit: () => undefined })).toBe(true)
    expect(hasRowEditAction({ getEditHref: () => '/admin/users/1' })).toBe(true)
    expect(hasRowDeleteAction({ onDelete: () => undefined })).toBe(true)
    expect(hasRowDeleteAction({ onBulkDelete: () => undefined })).toBe(true)
    expect(hasAnyRowAction({ moreActions: [] })).toBe(true)
  })
  it('resolves presentation automatically based on field count threshold', () => {
    expect(resolveActionPresentation(undefined, 4)).toBe('panel')
    expect(resolveActionPresentation(undefined, 5)).toBe('panel')
    expect(resolveActionPresentation(undefined, 6)).toBe('page')
    expect(resolveActionPresentation({ fieldCount: 9 }, 3)).toBe('page')
    expect(resolveActionPresentation({ fieldCount: 4, panelMaxFields: 3 }, 3)).toBe('page')
    expect(resolveActionPresentation({ presentation: 'modal', fieldCount: 9 }, 9)).toBe('modal')
    expect(resolveActionPresentation({ presentation: 'panel', fieldCount: 9 }, 9)).toBe('panel')
    expect(resolveActionPresentation({ presentation: 'page', fieldCount: 2 }, 2)).toBe('page')
  })

  it('resolves static and per-row more actions', () => {
    const row = { id: '1', locked: true }
    expect(resolveMoreActions(row, undefined)).toEqual([])
    expect(
      resolveMoreActions(row, [{ id: 'unlock', label: 'Buka Kunci', onSelect: () => undefined }])
    ).toHaveLength(1)
    expect(
      resolveMoreActions({ id: '2', locked: false }, (item) =>
        item.locked ? [{ id: 'unlock', label: 'Buka Kunci', onSelect: () => undefined }] : []
      )
    ).toEqual([])
  })

  it('validates safe navigation hrefs against open redirects and script schemes', () => {
    expect(isSafeNavigationHref('/admin/participants/1')).toBe(true)
    expect(isSafeNavigationHref('https://ceiltutor.example/admin/1')).toBe(true)
    expect(isSafeNavigationHref('//evil.example/phish')).toBe(false)
    expect(isSafeNavigationHref('javascript:alert(1)')).toBe(false)
    expect(isSafeNavigationHref('data:text/html,<script>')).toBe(false)
  })

  it('resolves static and dynamic bulk actions only when rows are selected', () => {
    const selected = [{ id: '1' }, { id: '2' }]
    expect(
      resolveBulkActions([], [{ id: 'export', label: 'Ekspor', onSelect: () => undefined }])
    ).toEqual([])
    expect(
      resolveBulkActions(selected, [{ id: 'export', label: 'Ekspor', onSelect: () => undefined }])
    ).toHaveLength(1)
    expect(
      resolveBulkActions(selected, (rows) => [
        { id: 'archive', label: `Arsipkan ${rows.length}`, onSelect: () => undefined }
      ])
    ).toHaveLength(1)
  })

  it('escapes LIKE wildcard characters and forwards AbortSignal cleanly', async () => {
    expect(toContainsIlikePattern('P1_LOOP%\\test')).toBe('%P1\\_LOOP\\%\\\\test%')

    const cancelError = new AxiosError('canceled', 'ERR_CANCELED')
    const normalized = normalizeApiError(cancelError)
    expect(normalized.code).toBe('REQUEST_CANCELED')
    expect(normalized.status).toBe(0)

    process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000'
    process.env.NEXT_PUBLIC_API_BASE_URL = '/api/v1'
    process.env.NEXT_PUBLIC_API_TIMEOUT_MS = '25000'
    process.env.NEXT_PUBLIC_QUERY_STALE_TIME_MS = '30000'
    process.env.NEXT_PUBLIC_QUERY_RETRY_COUNT = '1'
    process.env.NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH = '4000'

    const onError = vi.fn()
    const client = makeQueryClient({ onError })
    const queryCacheError = client.getQueryCache().config.onError
    queryCacheError?.(cancelError, { meta: {} } as never)
    expect(onError).not.toHaveBeenCalled()

    const retry = client.getDefaultOptions().queries?.retry
    if (typeof retry === 'function') {
      expect(retry(0, cancelError)).toBe(false)
    }

    const controller = new AbortController()
    const spy = vi.spyOn(apiClient, 'get').mockResolvedValue({
      data: {
        success: true,
        data: { items: [], page: 1, limit: 20, total: 0, totalPages: 0 },
        meta: { requestId: 'req-1' }
      }
    } as never)
    await listUsers({ page: 1, search: 'budi' }, controller.signal)
    expect(spy).toHaveBeenCalledWith('/users', {
      params: { page: 1, search: 'budi' },
      signal: controller.signal
    })
  })
})
