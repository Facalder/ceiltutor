import 'server-only'
import { getEnv } from '@/server/env'

export interface CursorPageResult<T> {
  items: T[]
  nextCursor: string | null
  hasMore: boolean
  limit: number
}

export interface OffsetPageResult<T> {
  items: T[]
  page: number
  limit: number
  total: number
  totalPages: number
}

export function clampPageLimit(requestedLimit?: number): number {
  const env = getEnv()
  if (requestedLimit === undefined || !Number.isFinite(requestedLimit)) {
    return env.DB_DEFAULT_PAGE_LIMIT
  }
  const normalized = Math.trunc(requestedLimit)
  if (normalized < 1) {
    return env.DB_DEFAULT_PAGE_LIMIT
  }
  return Math.min(normalized, env.DB_MAX_PAGE_LIMIT)
}

export function buildCursorPage<T>(
  rows: T[],
  limit: number,
  encodeCursor: (lastItem: T) => string
): CursorPageResult<T> {
  const hasMore = rows.length > limit
  const items = hasMore ? rows.slice(0, limit) : rows
  const lastItem = items.at(-1)
  const nextCursor = hasMore && lastItem !== undefined ? encodeCursor(lastItem) : null

  return {
    items,
    nextCursor,
    hasMore,
    limit
  }
}

export function buildOffsetPage<T>(
  items: T[],
  page: number,
  limit: number,
  total: number
): OffsetPageResult<T> {
  const safeTotal = Math.max(0, total)
  const totalPages = safeTotal === 0 ? 0 : Math.ceil(safeTotal / limit)

  return {
    items,
    page,
    limit,
    total: safeTotal,
    totalPages
  }
}
