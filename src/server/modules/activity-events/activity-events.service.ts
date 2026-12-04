import 'server-only'
import { NotFoundError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import type { DbExecutor } from '@/server/db'
import {
  buildCursorPage,
  clampPageLimit,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import type {
  ActivityEventCreatedDto,
  ActivityEventItemDto,
  CreateActivityEventInput,
  ListActivityEventsQuery
} from '@/shared/activity-events'
import type { ActivityEventType, UserRole } from '@/shared/constants'
import { type ActivityEventDetailRow, activityEventsRepository } from './activity-events.repository'

export interface ActivityEventActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
}

export interface ActivityEventsServiceDeps {
  repository: typeof activityEventsRepository
  clampLimit: (requestedLimit?: number) => number
  now: () => Date
}

function getDefaultDeps(): ActivityEventsServiceDeps {
  return {
    repository: activityEventsRepository,
    clampLimit: clampPageLimit,
    now: () => new Date()
  }
}

function toActivityEventItemDto(row: ActivityEventDetailRow): ActivityEventItemDto {
  return {
    id: row.id,
    userId: row.userId,
    sessionId: row.sessionId,
    eventType: row.eventType,
    metadata: row.metadata,
    requestId: row.requestId,
    occurredAt: row.occurredAt.toISOString()
  }
}

export function createActivityEventsService(customDeps?: Partial<ActivityEventsServiceDeps>) {
  const deps: ActivityEventsServiceDeps = {
    ...getDefaultDeps(),
    ...customDeps
  }

  return {
    async recordClientActivityEvent(
      actor: ActivityEventActorContext,
      input: CreateActivityEventInput
    ): Promise<ActivityEventCreatedDto> {
      assertRolePermission(actor.actorRole, 'session:read_own')

      if (input.sessionId) {
        const ownedId = await deps.repository.findOwnedTutorSessionId(
          input.sessionId,
          actor.actorId,
          undefined,
          actor.requestId ?? undefined
        )
        if (!ownedId) {
          throw new NotFoundError('Sesi tutor tidak ditemukan')
        }
      }

      const inserted = await deps.repository.insertActivityEvent(
        {
          userId: actor.actorId,
          sessionId: input.sessionId,
          eventType: input.eventType,
          metadata: input.metadata,
          requestId: actor.requestId,
          occurredAt: deps.now()
        },
        undefined,
        actor.requestId ?? undefined
      )

      return {
        id: inserted.id,
        eventType: inserted.eventType,
        sessionId: inserted.sessionId,
        occurredAt: inserted.occurredAt.toISOString()
      }
    },

    async recordSystemActivityEvent(
      params: {
        userId: string | null
        sessionId?: string | null
        eventType: ActivityEventType
        metadata?: Record<string, unknown> | null
        requestId?: string | null
        occurredAt?: Date
      },
      executor?: DbExecutor
    ): Promise<ActivityEventCreatedDto> {
      const inserted = await deps.repository.insertActivityEvent(
        {
          userId: params.userId,
          sessionId: params.sessionId ?? null,
          eventType: params.eventType,
          metadata: params.metadata ?? null,
          requestId: params.requestId ?? null,
          occurredAt: params.occurredAt ?? deps.now()
        },
        executor,
        params.requestId ?? undefined
      )

      return {
        id: inserted.id,
        eventType: inserted.eventType,
        sessionId: inserted.sessionId,
        occurredAt: inserted.occurredAt.toISOString()
      }
    },

    async listActivityEvents(
      actor: ActivityEventActorContext,
      query: ListActivityEventsQuery
    ): Promise<CursorPageResult<ActivityEventItemDto>> {
      assertRolePermission(actor.actorRole, 'audit:read')
      const fromDate = query.fromDate ? new Date(query.fromDate) : undefined
      const toDate = query.toDate ? new Date(query.toDate) : undefined
      if (fromDate && toDate && fromDate > toDate) {
        throw new ValidationError('fromDate tidak boleh lebih besar dari toDate')
      }
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'activity-events')

      const rows = await deps.repository.listActivityEventsCursor(
        {
          limit,
          cursorOccurredAt: cursor.timestamp,
          cursorId: cursor.id,
          eventType: query.eventType,
          sessionId: query.sessionId,
          userId: query.userId,
          fromDate,
          toDate
        },
        undefined,
        actor.requestId ?? undefined
      )

      return buildCursorPage(
        rows.map(toActivityEventItemDto),
        limit,
        (last) => `${last.occurredAt}|${last.id}`
      )
    }
  }
}

export const activityEventsService = createActivityEventsService()
