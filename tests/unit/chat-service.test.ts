import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, RequestTimeoutError } from '@/server/api/errors'
import { createChatService } from '@/server/modules/chat/chat.service'
import type {
  ChatPromptRecord,
  ChatSessionContextRow,
  CommitChatTurnInput
} from '@/server/modules/chat/chat.types'
import type { LlmConfigRowRecord } from '@/server/modules/llm-configs/llm-configs.types'
import { createEmptyProcessEvidence, policyRulesPayloadSchema } from '@/shared/policy'

const USER_ID = '11111111-1111-4111-8111-111111111111'
const SESSION_ID = '77777777-7777-4777-8777-777777777777'
const PROBLEM_ID = '22222222-2222-4222-8222-222222222222'
const POLICY_ID = '33333333-3333-4333-8333-333333333333'
const PROMPT_ID = '44444444-4444-4444-8444-444444444444'
const LLM_ID = '55555555-5555-4555-8555-555555555555'

function createFakeChatEnv(condition: 'treatment' | 'control') {
  const now = new Date('2026-12-05T00:20:00.000Z')
  let sessionState: ChatSessionContextRow = {
    id: SESSION_ID,
    userId: USER_ID,
    problemId: PROBLEM_ID,
    labSessionId: '66666666-6666-4666-8666-666666666666',
    policyConfigId: POLICY_ID,
    promptConfigId: PROMPT_ID,
    condition,
    currentCeiling: 'HC0',
    cumulativeEvidence: createEmptyProcessEvidence(),
    turnCount: 0,
    status: 'active',
    problemTitle: 'Linear Search Bug',
    problemLanguage: 'go',
    problemDescription: 'Perbaiki batas iterasi loop.',
    problemStarterCode: 'func search(a []int, x int) int { return -1 }'
  }

  const committedTurns: Array<CommitChatTurnInput & { id: string; createdAt: Date }> = []
  const events: string[] = []
  const attachedCallLogs: string[] = []
  let advanceShouldSucceed = true

  const policyConfig = {
    id: POLICY_ID,
    version: 'v1.0.0',
    name: 'Policy',
    enableHintCeiling: true,
    maxCeiling: 'HC3' as const,
    requireExpectedOutputForHc1: true,
    requireTracingForHc2: true,
    requireHypothesisForHc3: true,
    rulesConfig: policyRulesPayloadSchema.parse({}),
    isActive: true,
    isFrozen: true,
    frozenAt: '2026-12-05T00:00:00.000Z',
    deletedAt: null,
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-05T00:00:00.000Z'
  }

  const promptConfig: ChatPromptRecord = {
    id: PROMPT_ID,
    version: 'v1.0.0',
    defaultLlmConfigId: LLM_ID,
    stage1SystemPrompt: 'Ekstrak bukti.\n{{PROBLEM_CONTEXT}}',
    stage2TreatmentPrompt: 'Tutor.\n{{POLICY_DIRECTIVE}}\n{{PROBLEM_CONTEXT}}',
    controlSystemPrompt: 'Kontrol.\n{{POLICY_DIRECTIVE}}\n{{PROBLEM_CONTEXT}}'
  }

  const llmCandidate: LlmConfigRowRecord = {
    id: LLM_ID,
    name: 'Gemini Flash',
    version: 'v1.0.0',
    provider: 'google_gemini',
    modelId: 'gemini-2.5-flash',
    apiKeyEnvKey: 'GEMINI_API_KEY',
    temperature: 0.2,
    topP: 0.95,
    maxOutputTokens: 1024,
    timeoutMs: 20000,
    maxConcurrency: 15,
    priority: 10,
    extraParams: null,
    isActive: true,
    isFrozen: true,
    frozenAt: now,
    cooldownUntil: null,
    consecutiveFailures: 0,
    lastUsedAt: null,
    lastRateLimitedAt: null,
    lastErrorCode: null,
    deletedAt: null,
    createdAt: now,
    updatedAt: now
  }

  const repository = {
    findOwnedSessionContext: vi.fn(async (id: string, uid: string) =>
      id === sessionState.id && uid === sessionState.userId ? sessionState : null
    ),
    listConversationTurns: vi.fn(async () =>
      committedTurns.map((t) => ({
        turnIndex: t.turnIndex,
        studentMessage: t.studentMessage,
        tutorResponse: t.tutorResponse
      }))
    ),
    insertChatTurn: vi.fn(async (input: CommitChatTurnInput) => {
      const row = {
        ...input,
        id: `88888888-8888-4888-8888-${String(committedTurns.length + 1).padStart(12, '0')}`,
        createdAt: now
      }
      committedTurns.push(row)
      return { id: row.id, createdAt: row.createdAt }
    }),
    advanceTutorSessionState: vi.fn(async (params) => {
      if (!advanceShouldSucceed) return false
      sessionState = {
        ...sessionState,
        currentCeiling: params.nextCeiling,
        cumulativeEvidence: params.nextCumulativeEvidence,
        turnCount: params.expectedTurnCount + 1
      }
      return true
    }),
    attachTurnIdToCallLogs: vi.fn(async (_reqId: string, _sid: string, turnId: string) => {
      attachedCallLogs.push(turnId)
    })
  }

  const extractDebuggingEvidence = vi.fn(async () => ({
    evidence: {
      hasSymptom: true,
      hasExpectedOutput: true,
      hasActualOutput: true,
      hasTracingResult: false,
      hasHypothesis: false,
      observedCodeArea: 'loop',
      summary: 'Gejala dan output lengkap'
    },
    isDirectSolutionAttempt: false,
    attempts: [],
    usedLlmConfigId: LLM_ID,
    usedModelId: 'gemini-2.5-flash'
  }))

  const generateTutorResponse = vi.fn(async () => ({
    text: 'Coba periksa batas indeks perulangan Anda.',
    attempts: [],
    usedLlmConfigId: LLM_ID,
    usedModelId: 'gemini-2.5-flash',
    latencyMs: 110
  }))

  const service = createChatService({
    repository: repository as never,
    resolveEffectivePolicy: async () => ({
      policyConfig,
      matchedBindingIds: [],
      resolvedFromFallback: true,
      promptConfigId: PROMPT_ID,
      llmConfigId: LLM_ID,
      tamInstrumentId: null,
      consentProtocolId: null,
      extraOverrides: {}
    }),
    findPolicyConfigById: async () => policyConfig,
    findPromptConfigById: async () => promptConfig,
    findActiveDefaultPromptConfig: async () => promptConfig,
    resolveLlmPoolCandidates: async () => [llmCandidate],
    recordCallAttempt: async () => {},
    extractDebuggingEvidence: extractDebuggingEvidence as never,
    generateTutorResponse: generateTutorResponse as never,
    recordActivityEvent: async (params) => {
      events.push(params.eventType)
    },
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    getHistoryLimit: () => 100
  })

  return {
    service,
    committedTurns,
    events,
    attachedCallLogs,
    extractDebuggingEvidence,
    generateTutorResponse,
    getSessionState: () => sessionState,
    setSessionStatus: (status: ChatSessionContextRow['status']) => {
      sessionState = { ...sessionState, status }
    },
    setAdvanceShouldSucceed: (v: boolean) => {
      advanceShouldSucceed = v
    }
  }
}

describe('chat orchestration service', () => {
  it('runs Stage 1 -> Policy HC1 -> Stage 2 and returns strictly blinded DTO', async () => {
    const env = createFakeChatEnv('treatment')
    const actor = {
      actorId: USER_ID,
      actorRole: 'student' as const,
      labSessionId: null,
      requestId: 'req-1'
    }

    await expect(
      env.service.sendMessage(
        { ...actor, actorRole: 'moderator' },
        { sessionId: SESSION_ID, message: 'Hi' }
      )
    ).rejects.toThrow(ForbiddenError)

    const reply = await env.service.sendMessage(actor, {
      sessionId: SESSION_ID,
      message: 'Harusnya 1 tapi hasilnya -1.'
    })

    expect(Object.keys(reply).sort()).toEqual(['createdAt', 'turnId', 'tutorResponse'])
    expect(env.extractDebuggingEvidence).toHaveBeenCalledTimes(1)
    expect(env.committedTurns[0]!.previousCeiling).toBe('HC0')
    expect(env.committedTurns[0]!.lockedCeiling).toBe('HC1')
    expect(env.getSessionState().turnCount).toBe(1)
    expect(env.getSessionState().currentCeiling).toBe('HC1')
    expect(env.attachedCallLogs).toEqual([reply.turnId])
    expect(env.events).toEqual(['turn_submitted'])

    env.setSessionStatus('completed')
    await expect(
      env.service.sendMessage(actor, { sessionId: SESSION_ID, message: 'Lagi' })
    ).rejects.toThrow(ConflictError)
  })

  it('skips Stage 1 on control, avoids corrupt turn on timeout, and blocks parallel races', async () => {
    const env = createFakeChatEnv('control')
    const actor = {
      actorId: USER_ID,
      actorRole: 'student' as const,
      labSessionId: null,
      requestId: 'req-2'
    }

    env.generateTutorResponse.mockRejectedValueOnce(new RequestTimeoutError())
    await expect(
      env.service.sendMessage(actor, { sessionId: SESSION_ID, message: 'Tolong bantu' })
    ).rejects.toThrow(RequestTimeoutError)
    expect(env.committedTurns).toHaveLength(0)
    expect(env.events).toEqual(['turn_failed'])

    const okReply = await env.service.sendMessage(actor, {
      sessionId: SESSION_ID,
      message: 'Tolong bantu'
    })
    expect(okReply.tutorResponse).toContain('Coba periksa')
    expect(env.extractDebuggingEvidence).not.toHaveBeenCalled()
    expect(env.committedTurns[0]!.lockedCeiling).toBeNull()

    env.setAdvanceShouldSucceed(false)
    await expect(
      env.service.sendMessage(actor, { sessionId: SESSION_ID, message: 'Paralel' })
    ).rejects.toThrow(ConflictError)
  })

  it('rejects same-session concurrent turns in flight and clamps HC0/HC1 code patch leaks', async () => {
    const env = createFakeChatEnv('treatment')
    const actor = {
      actorId: USER_ID,
      actorRole: 'student' as const,
      labSessionId: null,
      requestId: 'req-3'
    }
    env.generateTutorResponse.mockImplementationOnce(async () => {
      await expect(
        env.service.sendMessage(actor, { sessionId: SESSION_ID, message: 'Dobel klik' })
      ).rejects.toThrow(ConflictError)
      return {
        text: 'Ini solusinya:\n```go\nfunc search(a []int, x int) int {\n  for i := 0; i < len(a); i++ {\n    if a[i] == x { return i }\n  }\n  return -1\n}\n```',
        attempts: [],
        usedLlmConfigId: LLM_ID,
        usedModelId: 'gemini-2.5-flash',
        latencyMs: 50
      }
    })
    const guarded = await env.service.sendMessage(actor, {
      sessionId: SESSION_ID,
      message: 'Harusnya 1 tapi -1'
    })
    expect(guarded.tutorResponse).not.toContain('```go')
  })
})
