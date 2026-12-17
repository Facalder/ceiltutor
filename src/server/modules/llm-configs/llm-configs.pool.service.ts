import 'server-only'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import {
  buildCursorPage,
  type CursorPageResult,
  decodeTimestampIdCursor
} from '@/server/db/pagination'
import type { ListLlmCallLogsQuery, LlmCallLogDto } from '@/shared/llm'
import {
  getDefaultLlmConfigsServiceDeps,
  type LlmConfigsServiceDeps,
  toLlmCallLogDto
} from './llm-configs.helpers'
import type { InsertLlmCallLogInput, LlmConfigRowRecord } from './llm-configs.types'

export function createLlmConfigsPoolService(customDeps?: Partial<LlmConfigsServiceDeps>) {
  const deps: LlmConfigsServiceDeps = {
    ...getDefaultLlmConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async listLlmCallLogs(
      actor: RequestActorContext,
      query: ListLlmCallLogsQuery
    ): Promise<CursorPageResult<LlmCallLogDto>> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const limit = deps.clampLimit(query.limit)
      const cursor = decodeTimestampIdCursor(query.cursor, 'call logs')
      const rows = await deps.logsRepository.listLlmCallLogsCursor(
        {
          limit,
          cursorCreatedAt: cursor.timestamp,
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
