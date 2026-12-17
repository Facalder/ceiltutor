import 'server-only'
import { randomUUID } from 'node:crypto'
import {
  AppError,
  ConflictError,
  NotFoundError,
  RequestTimeoutError,
  ServiceUnavailableError
} from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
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
  commitChatTurnTransaction,
  createLlmAttemptRecorder,
  getDefaultChatServiceDeps,
  resolveSessionPolicyAndPrompt,
  runLlmStepWithFailureLog
} from './chat.helpers'

export function createChatService(customDeps?: Partial<ChatServiceDeps>) {
  const deps: ChatServiceDeps = {
    ...getDefaultChatServiceDeps(),
    ...customDeps
  }

  return {
    async sendMessage(
      actor: RequestActorContext,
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
          labSessionId: session.labSessionId ?? actor.labSessionId ?? null,
          condition: session.condition,
          lockedPolicyConfigId: session.policyConfigId,
          lockedPromptConfigId: session.promptConfigId,
          requestId: actor.requestId ?? null
        })

      const candidates = await deps.resolveLlmPoolCandidates(
        preferredLlmConfigId,
        actor.requestId ?? null
      )
      if (candidates.length === 0) {
        throw new ServiceUnavailableError('Tidak ada konfigurasi model LLM aktif yang tersedia')
      }

      const callCorrelationId = randomUUID()
      const nextTurnIndex = session.turnCount + 1
      const failureMeta = {
        userId: actor.actorId,
        sessionId: session.id,
        turnIndex: nextTurnIndex,
        requestId: callCorrelationId
      }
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
      let generationStage: 'stage2_generate' | 'control_generate'

      if (mode === 'adaptive_ceiling') {
        const stage1Prompt = assembleStage1SystemPrompt(promptConfig, problemContext)
        const stage1 = await runLlmStepWithFailureLog(deps, failureMeta, () =>
          deps.extractDebuggingEvidence({
            systemInstruction: stage1Prompt,
            messages,
            candidates,
            hooks,
            abortSignal
          })
        )
        extractedEvidence = stage1.evidence
        isDirectSolutionAttempt = stage1.isDirectSolutionAttempt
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

      const responseSystemPrompt =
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

      const generation = await runLlmStepWithFailureLog(deps, failureMeta, () =>
        deps.generateTutorResponse({
          stage: generationStage,
          systemInstruction: responseSystemPrompt,
          messages,
          candidates,
          hooks,
          abortSignal
        })
      )

      if (abortSignal?.aborted) {
        throw new RequestTimeoutError('Permintaan chat melebihi batas waktu eksekusi')
      }

      const committed = await commitChatTurnTransaction(deps, {
        turnInput: {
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
        userId: actor.actorId,
        expectedTurnCount: session.turnCount,
        nextCeiling: decision.lockedCeiling ?? session.currentCeiling,
        callCorrelationId,
        requestId: actor.requestId ?? null,
        commitTime: deps.now()
      })

      return {
        turnId: committed.id,
        tutorResponse: generation.text,
        createdAt: committed.createdAt.toISOString()
      }
    }
  }
}

export const chatService = createChatService()
