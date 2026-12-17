import 'server-only'
import type { softDeleteArchives } from '@/server/db/schema'

export type TrashArchiveRow = Omit<
  typeof softDeleteArchives.$inferSelect,
  'createdAt' | 'updatedAt'
>
