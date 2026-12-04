import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import type { DbExecutor } from '@/server/db'
import type { ActivityEventCreatedDto, CreateActivityEventInput } from '@/shared/activity-events'
import type { ActivityEventType, UserRole } from '@/shared/constants'
import { activityEventsRepository } from './activity-events.repository'

export interface ActivityEventActorContext {
  actorId: string
  actorRole: UserRole
  requestId: string | null
}

export interface ActivityEventsServiceDeps {
  repository: typeof activityEventsRepository
  now: () => Date
}

function getDefaultDeps(): ActivityEventsServiceDeps {
  return {
    repository: activityEventsRepository,
    now: () => new Date()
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
    }
  }
}

export const activityEventsService = createActivityEventsService()
