import { describe, expect, it } from 'vitest'
import {
  isSafeNavigationHref,
  resolveActionPresentation,
  resolveBulkActions,
  resolveMoreActions
} from '@/components/ui/table/data-table-features'

describe('data-table action helpers', () => {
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
})
