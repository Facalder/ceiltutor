import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  AppError,
  ConflictError,
  isUniqueConstraintError,
  NotFoundError,
  RequestTimeoutError,
  ServiceUnavailableError
} from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import {
  assembleControlSystemPrompt,
  assembleStage1SystemPrompt,
  assembleStage2SystemPrompt
} from '@/server/modules/prompts/prompts.assembler'
import {
  evaluateHintCeilingPolicy,
  resolveConditionPolicyMode,
  resolvePolicyDirective,
  verifyTurnPolicyConsistency
} from '@/server/policy'
import type { ChatTurnResponseDto, SendChatMessageInput } from '@/shared/chat'
import {
  buildConversationMessages,
  type ChatServiceDeps,
  createLlmAttemptRecorder,
  getDefaultChatServiceDeps,
  resolveSessionPolicyAndPrompt
} from './chat.helpers'
import type { ChatActorContext } from './chat.types'

async function recordTurnFailureBestEffort(
  deps: ChatServiceDeps,
  params: {
    userId: string
    sessionId: string
    turnIndex: number
    requestId: string
    error: unknown
  }
): Promise<void> {
  try {
    const code = params.error instanceof AppError ? params.error.code : 'LLM_PIPELINE_FAILED'
    await deps.recordActivityEvent({
      userId: params.userId,
      sessionId: params.sessionId,
      eventType: 'turn_failed',
      metadata: { turnIndex: params.turnIndex, errorCode: code },
      requestId: params.requestId,
      occurredAt: deps.now()
    })
  } catch {
    return
  }
}

export function createChatService(customDeps?: Partial<ChatServiceDeps>) {
  const deps: ChatServiceDeps = {
    ...getDefaultChatServiceDeps(),
    ...customDeps
  }

  return {
    async sendMessage(
      actor: ChatActorContext,
      input: SendChatMessageInput,
      abortSignal?: AbortSignal
    ): Promise<ChatTurnResponseDto> {
      assertRolePermission(actor.actorRole, 'chat:send')

      const session = await deps.repository.findOwnedSessionContext(
        input.sessionId,
        actor.actorId,
        undefined,
        actor.requestId ?? undefined
      )
      if (!session) {
        throw new NotFoundError('Sesi tutor tidak ditemukan')
      }
      if (session.status !== 'active') {
        throw new ConflictError('Sesi tutor telah berakhir dan tidak dapat menerima pesan baru')
      }

      const history = await deps.repository.listConversationTurns(
        session.id,
        deps.getHistoryLimit(),
        undefined,
        actor.requestId ?? undefined
      )

      const { policyConfig, promptConfig, preferredLlmConfigId } =
        await resolveSessionPolicyAndPrompt(deps, {
          sessionId: session.id,
          labSessionId: session.labSessionId ?? actor.labSessionId,
          condition: session.condition,
          lockedPolicyConfigId: session.policyConfigId,
          lockedPromptConfigId: session.promptConfigId,
          requestId: actor.requestId
        })

      const candidates = await deps.resolveLlmPoolCandidates(preferredLlmConfigId, actor.requestId)
      if (candidates.length === 0) {
        throw new ServiceUnavailableError('Tidak ada konfigurasi model LLM aktif yang tersedia')
      }

      const callCorrelationId = randomUUID()
      const nextTurnIndex = session.turnCount + 1
      const messages = buildConversationMessages(history, input.message)
      const problemContext = {
        title: session.problemTitle,
        language: session.problemLanguage,
        description: session.problemDescription,
        starterCode: session.problemStarterCode
      }
      const onAttempt = createLlmAttemptRecorder(deps, {
        requestId: callCorrelationId,
        sessionId: session.id,
        condition: session.condition,
        promptConfigId: promptConfig.id
      })
      const hooks = { onAttempt, now: deps.now }
      const mode = resolveConditionPolicyMode(session.condition, policyConfig)

      let extractedEvidence = null
      let isDirectSolutionAttempt = false
      let responseSystemPrompt: string
      let generationStage: 'stage2_generate' | 'control_generate'

      if (mode === 'adaptive_ceiling') {
        const stage1Prompt = assembleStage1SystemPrompt(promptConfig, problemContext)
        try {
          const stage1 = await deps.extractDebuggingEvidence({
            systemInstruction: stage1Prompt,
            messages,
            candidates,
            hooks,
            abortSignal
          })
          extractedEvidence = stage1.evidence
          isDirectSolutionAttempt = stage1.isDirectSolutionAttempt
        } catch (error) {
          await recordTurnFailureBestEffort(deps, {
            userId: actor.actorId,
            sessionId: session.id,
            turnIndex: nextTurnIndex,
            requestId: callCorrelationId,
            error
          })
          throw error
        }
        generationStage = 'stage2_generate'
      } else {
        generationStage = 'control_generate'
      }

      if (abortSignal?.aborted) {
        throw new RequestTimeoutError('Permintaan chat melebihi batas waktu eksekusi')
      }

      const decision = evaluateHintCeilingPolicy({
        condition: session.condition,
        previousCeiling: mode === 'adaptive_ceiling' ? session.currentCeiling : null,
        previousEvidence: session.cumulativeEvidence,
        extractedEvidence,
        policyConfig,
        turnIndex: nextTurnIndex,
        isDirectSolutionAttempt
      })
      const directive = resolvePolicyDirective(decision)

      responseSystemPrompt =
        generationStage === 'stage2_generate'
          ? assembleStage2SystemPrompt(promptConfig, directive, problemContext)
          : assembleControlSystemPrompt(promptConfig, directive, problemContext)

      const consistency = verifyTurnPolicyConsistency({
        condition: session.condition,
        policyConfig,
        previousCeiling: decision.previousCeiling,
        lockedCeiling: decision.lockedCeiling,
        cumulativeEvidenceSnapshot: decision.nextCumulativeEvidence,
        turnIndex: nextTurnIndex,
        isDirectSolutionAttempt
      })
      if (!consistency.valid) {
        throw new AppError({
          status: 500,
          code: 'POLICY_CONSISTENCY_ERROR',
          message: 'Inkonsistensi kebijakan turn terdeteksi',
          expose: false,
          details: consistency.issues
        })
      }

      let generation: Awaited<ReturnType<typeof deps.generateTutorResponse>>
      try {
        generation = await deps.generateTutorResponse({
          stage: generationStage,
          systemInstruction: responseSystemPrompt,
          messages,
          candidates,
          hooks,
          abortSignal
        })
      } catch (error) {
        await recordTurnFailureBestEffort(deps, {
          userId: actor.actorId,
          sessionId: session.id,
          turnIndex: nextTurnIndex,
          requestId: callCorrelationId,
          error
        })
        throw error
      }

      if (abortSignal?.aborted) {
        throw new RequestTimeoutError('Permintaan chat melebihi batas waktu eksekusi')
      }

      const commitTime = deps.now()
      try {
        const committed = await deps.runInTransaction(async (tx) => {
          const turn = await deps.repository.insertChatTurn(
            {
              sessionId: session.id,
              turnIndex: nextTurnIndex,
              studentMessage: input.message,
              extractedEvidence: decision.extractedEvidence,
              cumulativeEvidenceSnapshot: decision.nextCumulativeEvidence,
              previousCeiling: decision.previousCeiling,
              lockedCeiling: decision.lockedCeiling,
              tutorResponse: generation.text,
              promptConfigId: promptConfig.id,
              llmConfigId: generation.usedLlmConfigId,
              modelId: generation.usedModelId,
              latencyMs: generation.latencyMs
            },
            tx,
            actor.requestId ?? undefined
          )

          const advanced = await deps.repository.advanceTutorSessionState(
            {
              sessionId: session.id,
              userId: actor.actorId,
              expectedTurnCount: session.turnCount,
              nextCeiling: decision.lockedCeiling ?? session.currentCeiling,
              nextCumulativeEvidence: decision.nextCumulativeEvidence,
              now: commitTime
            },
            tx,
            actor.requestId ?? undefined
          )
          if (!advanced) {
            throw new ConflictError(
              'Sesi mengalami pembaruan bersamaan atau telah ditutup. Silakan kirim ulang.'
            )
          }

          await deps.repository.attachTurnIdToCallLogs(callCorrelationId, session.id, turn.id, tx)
          await deps.recordActivityEvent(
            {
              userId: actor.actorId,
              sessionId: session.id,
              eventType: 'turn_submitted',
              metadata: { turnIndex: nextTurnIndex, latencyMs: generation.latencyMs },
              requestId: actor.requestId,
              occurredAt: commitTime
            },
            tx
          )
          return turn
        })

        return {
          turnId: committed.id,
          tutorResponse: generation.text,
          createdAt: committed.createdAt.toISOString()
        }
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          throw new ConflictError('Permintaan chat paralel terdeteksi, silakan tunggu sebentar')
        }
        throw error
      }
    }
  }
}

export const chatService = createChatService()
