import 'server-only'
import { and, desc, eq, isNull } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { chatTurns, llmCallLogs, problems, tutorSessions } from '@/server/db/schema'
import type { HintCeiling } from '@/shared/constants'
import type { ProcessEvidence } from '@/shared/policy'
import type {
  ChatHistoryTurnRow,
  ChatSessionContextRow,
  CommitChatTurnInput,
  CommittedChatTurnRow
} from './chat.types'

export const chatRepository = {
  async findOwnedSessionContext(
    sessionId: string,
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ChatSessionContextRow | null> {
    const rows = await measureDbQuery(
      'chat.findOwnedSessionContext',
      () =>
        executor
          .select({
            id: tutorSessions.id,
            userId: tutorSessions.userId,
            problemId: tutorSessions.problemId,
            labSessionId: tutorSessions.labSessionId,
            policyConfigId: tutorSessions.policyConfigId,
            promptConfigId: tutorSessions.promptConfigId,
            condition: tutorSessions.condition,
            currentCeiling: tutorSessions.currentCeiling,
            cumulativeEvidence: tutorSessions.cumulativeEvidence,
            turnCount: tutorSessions.turnCount,
            status: tutorSessions.status,
            problemTitle: problems.title,
            problemLanguage: problems.language,
            problemDescription: problems.description,
            problemStarterCode: problems.starterCode
          })
          .from(tutorSessions)
          .innerJoin(problems, eq(tutorSessions.problemId, problems.id))
          .where(
            and(
              eq(tutorSessions.id, sessionId),
              eq(tutorSessions.userId, userId),
              isNull(tutorSessions.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async listConversationTurns(
    sessionId: string,
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<ChatHistoryTurnRow[]> {
    const rows = await measureDbQuery(
      'chat.listConversationTurns',
      () =>
        executor
          .select({
            turnIndex: chatTurns.turnIndex,
            studentMessage: chatTurns.studentMessage,
            tutorResponse: chatTurns.tutorResponse
          })
          .from(chatTurns)
          .where(eq(chatTurns.sessionId, sessionId))
          .orderBy(desc(chatTurns.turnIndex))
          .limit(limit),
      { requestId }
    )
    return rows.reverse()
  },

  async insertChatTurn(
    input: CommitChatTurnInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<CommittedChatTurnRow> {
    const rows = await measureDbQuery(
      'chat.insertChatTurn',
      () =>
        executor
          .insert(chatTurns)
          .values({
            sessionId: input.sessionId,
            turnIndex: input.turnIndex,
            studentMessage: input.studentMessage,
            extractedEvidence: input.extractedEvidence,
            cumulativeEvidenceSnapshot: input.cumulativeEvidenceSnapshot,
            previousCeiling: input.previousCeiling,
            lockedCeiling: input.lockedCeiling,
            tutorResponse: input.tutorResponse,
            promptConfigId: input.promptConfigId,
            llmConfigId: input.llmConfigId,
            modelId: input.modelId,
            latencyMs: input.latencyMs
          })
          .returning({
            id: chatTurns.id,
            createdAt: chatTurns.createdAt
          }),
      { requestId }
    )
    return rows[0]!
  },

  async advanceTutorSessionState(
    params: {
      sessionId: string
      userId: string
      expectedTurnCount: number
      nextCeiling: HintCeiling
      nextCumulativeEvidence: ProcessEvidence
      now: Date
    },
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<boolean> {
    const rows = await measureDbQuery(
      'chat.advanceTutorSessionState',
      () =>
        executor
          .update(tutorSessions)
          .set({
            currentCeiling: params.nextCeiling,
            cumulativeEvidence: params.nextCumulativeEvidence,
            turnCount: params.expectedTurnCount + 1,
            lastActivityAt: params.now
          })
          .where(
            and(
              eq(tutorSessions.id, params.sessionId),
              eq(tutorSessions.userId, params.userId),
              eq(tutorSessions.status, 'active'),
              eq(tutorSessions.turnCount, params.expectedTurnCount),
              isNull(tutorSessions.deletedAt)
            )
          )
          .returning({ id: tutorSessions.id }),
      { requestId }
    )
    return rows.length > 0
  },

  async attachTurnIdToCallLogs(
    requestId: string,
    sessionId: string,
    turnId: string,
    executor: DbExecutor = getDb()
  ): Promise<void> {
    await measureDbQuery(
      'chat.attachTurnIdToCallLogs',
      () =>
        executor
          .update(llmCallLogs)
          .set({ turnId })
          .where(
            and(
              eq(llmCallLogs.requestId, requestId),
              eq(llmCallLogs.sessionId, sessionId),
              isNull(llmCallLogs.turnId)
            )
          ),
      { requestId }
    )
  }
}
