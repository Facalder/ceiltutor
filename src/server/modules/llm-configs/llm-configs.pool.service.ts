import 'server-only'
import { ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { buildCursorPage, type CursorPageResult } from '@/server/db/pagination'
import type { ListLlmCallLogsQuery, LlmCallLogDto } from '@/shared/llm'
import { getDefaultLlmConfigsServiceDeps, type LlmConfigsServiceDeps } from './llm-configs.helpers'
import { toLlmCallLogDto } from './llm-configs.mapper'
import type {
  InsertLlmCallLogInput,
  LlmActorContext,
  LlmConfigRowRecord
} from './llm-configs.types'

function decodeCallLogCursor(cursor?: string): { createdAt?: Date; id?: string } {
  if (!cursor) {
    return {}
  }
  const [iso, id] = cursor.split('|')
  if (!iso || !id) {
    throw new ValidationError('Cursor pagination tidak valid')
  }
  const parsedDate = new Date(iso)
  if (Number.isNaN(parsedDate.getTime())) {
    throw new ValidationError('Cursor waktu pagination tidak valid')
  }
  return { createdAt: parsedDate, id }
}

export function createLlmConfigsPoolService(customDeps?: Partial<LlmConfigsServiceDeps>) {
  const deps: LlmConfigsServiceDeps = {
    ...getDefaultLlmConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async listLlmCallLogs(
      actor: LlmActorContext,
      query: ListLlmCallLogsQuery
    ): Promise<CursorPageResult<LlmCallLogDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeCallLogCursor(query.cursor)
      const rows = await deps.logsRepository.listLlmCallLogsCursor(
        {
          limit,
          cursorCreatedAt: cursor.createdAt,
          cursorId: cursor.id,
          sessionId: query.sessionId,
          stage: query.stage,
          status: query.status
        },
        undefined,
        actor.requestId ?? undefined
      )
      return buildCursorPage(
        rows.map(toLlmCallLogDto),
        limit,
        (last) => `${last.createdAt}|${last.id}`
      )
    },

    async resolveLlmPoolCandidates(
      preferredLlmConfigId?: string | null,
      requestId: string | null = null
    ): Promise<LlmConfigRowRecord[]> {
      const pool = await deps.repository.listActiveLlmPool(
        deps.getMaxPageLimit(),
        undefined,
        requestId ?? undefined
      )
      if (!preferredLlmConfigId) {
        return pool
      }
      const preferred = pool.find((item) => item.id === preferredLlmConfigId)
      if (!preferred) {
        return pool
      }
      return [preferred, ...pool.filter((item) => item.id !== preferredLlmConfigId)]
    },

    async recordCallAttempt(
      params: {
        callLog: InsertLlmCallLogInput
        cooldownSeconds?: number
      },
      requestId: string | null = null
    ): Promise<void> {
      const now = deps.now()
      await deps.logsRepository.insertLlmCallLog(params.callLog, undefined, requestId ?? undefined)
      if (!params.callLog.llmConfigId) {
        return
      }
      if (params.callLog.status === 'success') {
        await deps.logsRepository.recordLlmConfigSuccess(
          params.callLog.llmConfigId,
          now,
          undefined,
          requestId ?? undefined
        )
        return
      }
      const isRateLimited = params.callLog.status === 'rate_limited'
      const effectiveCooldownSeconds =
        params.cooldownSeconds ?? deps.getLlmOperationalBounds().defaultCooldownSeconds
      const cooldownUntil =
        isRateLimited && effectiveCooldownSeconds > 0
          ? new Date(now.getTime() + effectiveCooldownSeconds * 1000)
          : null
      await deps.logsRepository.recordLlmConfigFailure(
        {
          id: params.callLog.llmConfigId,
          failedAt: now,
          errorCode: params.callLog.errorCode ?? params.callLog.status,
          isRateLimited,
          cooldownUntil
        },
        undefined,
        requestId ?? undefined
      )
    }
  }
}

export const llmConfigsPoolService = createLlmConfigsPoolService()
