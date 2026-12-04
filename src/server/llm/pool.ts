import 'server-only'
import { APICallError, JSONParseError, NoObjectGeneratedError, TypeValidationError } from 'ai'
import {
  BadGatewayError,
  RateLimitError,
  RequestTimeoutError,
  ServiceUnavailableError
} from '@/server/api/errors'
import { getEnv } from '@/server/env'
import type { LlmCallStatus, LlmStage } from '@/shared/constants'
import type { LlmAttemptTrace, LlmExecutionHookOptions, LlmRuntimeCandidate } from './types'

const activeSlotsByConfigId = new Map<string, number>()
let globalActiveSlots = 0

export function resetLlmConcurrencySlots(): void {
  activeSlotsByConfigId.clear()
  globalActiveSlots = 0
}

export function tryAcquireConcurrencySlot(
  configId: string,
  maxConcurrency: number,
  globalMaxConcurrency: number = getEnv().LLM_MAX_CONCURRENCY
): boolean {
  if (globalActiveSlots >= globalMaxConcurrency) {
    return false
  }
  const current = activeSlotsByConfigId.get(configId) ?? 0
  if (current >= maxConcurrency) {
    return false
  }
  globalActiveSlots += 1
  activeSlotsByConfigId.set(configId, current + 1)
  return true
}

export function releaseConcurrencySlot(configId: string): void {
  const current = activeSlotsByConfigId.get(configId) ?? 0
  if (current <= 0) {
    return
  }
  globalActiveSlots = Math.max(0, globalActiveSlots - 1)
  if (current === 1) {
    activeSlotsByConfigId.delete(configId)
    return
  }
  activeSlotsByConfigId.set(configId, current - 1)
}

export function filterEligiblePoolCandidates(
  candidates: readonly LlmRuntimeCandidate[],
  now: Date
): LlmRuntimeCandidate[] {
  return candidates.filter((item) => !item.cooldownUntil || item.cooldownUntil <= now)
}

export interface ClassifiedLlmError {
  status: LlmCallStatus
  httpStatus: number | null
  errorCode: string
  retryable: boolean
}

export function classifyAiSdkError(error: unknown): ClassifiedLlmError {
  if (
    NoObjectGeneratedError.isInstance(error) ||
    JSONParseError.isInstance(error) ||
    TypeValidationError.isInstance(error)
  ) {
    return {
      status: 'invalid_json',
      httpStatus: null,
      errorCode: 'INVALID_STRUCTURED_OUTPUT',
      retryable: false
    }
  }

  if (APICallError.isInstance(error)) {
    const httpStatus = error.statusCode ?? null
    if (httpStatus === 429) {
      return {
        status: 'rate_limited',
        httpStatus,
        errorCode: 'HTTP_429_RATE_LIMITED',
        retryable: true
      }
    }
    if (httpStatus === 408 || httpStatus === 504) {
      return {
        status: 'timeout',
        httpStatus,
        errorCode: `HTTP_${httpStatus}_TIMEOUT`,
        retryable: true
      }
    }
    return {
      status: 'error',
      httpStatus,
      errorCode: httpStatus ? `HTTP_${httpStatus}` : 'API_CALL_ERROR',
      retryable: error.isRetryable
    }
  }

  if (
    error instanceof Error &&
    (error.name === 'AbortError' ||
      error.name === 'TimeoutError' ||
      error.message.toLowerCase().includes('timeout'))
  ) {
    return {
      status: 'timeout',
      httpStatus: 408,
      errorCode: 'REQUEST_TIMEOUT',
      retryable: true
    }
  }

  return {
    status: 'error',
    httpStatus: null,
    errorCode: 'UNKNOWN_LLM_ERROR',
    retryable: true
  }
}

export function mapClassifiedErrorToAppError(classified: ClassifiedLlmError): Error {
  switch (classified.status) {
    case 'rate_limited':
      return new RateLimitError(getEnv().LLM_RATE_LIMIT_COOLDOWN_SECONDS)
    case 'timeout':
      return new RequestTimeoutError()
    case 'invalid_json':
    case 'error':
      return new BadGatewayError('Layanan tutor AI gagal memproses permintaan saat ini')
    case 'success':
      return new BadGatewayError()
  }
}

export interface FailoverExecutionResult<T> {
  result: T
  candidate: LlmRuntimeCandidate
  attempts: LlmAttemptTrace[]
}

export async function executeWithLlmFailover<T>(params: {
  stage: LlmStage
  candidates: readonly LlmRuntimeCandidate[]
  run: (candidate: LlmRuntimeCandidate) => Promise<{
    value: T
    promptTokens: number | null
    completionTokens: number | null
    totalTokens: number | null
  }>
  hooks?: LlmExecutionHookOptions
}): Promise<{
  outcome: FailoverExecutionResult<T> | null
  attempts: LlmAttemptTrace[]
  lastFailure: ClassifiedLlmError | null
}> {
  const env = getEnv()
  const nowFn = params.hooks?.now ?? (() => new Date())
  const eligible = filterEligiblePoolCandidates(params.candidates, nowFn())
  if (eligible.length === 0) {
    throw new ServiceUnavailableError(
      'Seluruh kuota model LLM sedang sibuk atau dalam masa cooldown'
    )
  }

  const attempts: LlmAttemptTrace[] = []
  let lastFailure: ClassifiedLlmError | null = null

  for (let index = 0; index < eligible.length; index += 1) {
    const candidate = eligible[index]!
    const acquired = tryAcquireConcurrencySlot(
      candidate.id,
      candidate.maxConcurrency,
      env.LLM_MAX_CONCURRENCY
    )
    if (!acquired) {
      continue
    }

    const startedAt = Date.now()
    try {
      const generated = await params.run(candidate)
      const trace: LlmAttemptTrace = {
        llmConfigId: candidate.id,
        modelId: candidate.modelId,
        stage: params.stage,
        temperature: candidate.temperature,
        topP: candidate.topP,
        attemptNumber: attempts.length + 1,
        status: 'success',
        httpStatus: 200,
        errorCode: null,
        durationMs: Math.max(0, Date.now() - startedAt),
        promptTokens: generated.promptTokens,
        completionTokens: generated.completionTokens,
        totalTokens: generated.totalTokens
      }
      attempts.push(trace)
      await params.hooks?.onAttempt?.(trace)
      return {
        outcome: { result: generated.value, candidate, attempts },
        attempts,
        lastFailure: null
      }
    } catch (error) {
      const classified = classifyAiSdkError(error)
      lastFailure = classified
      const trace: LlmAttemptTrace = {
        llmConfigId: candidate.id,
        modelId: candidate.modelId,
        stage: params.stage,
        temperature: candidate.temperature,
        topP: candidate.topP,
        attemptNumber: attempts.length + 1,
        status: classified.status,
        httpStatus: classified.httpStatus,
        errorCode: classified.errorCode,
        durationMs: Math.max(0, Date.now() - startedAt),
        promptTokens: null,
        completionTokens: null,
        totalTokens: null
      }
      attempts.push(trace)
      await params.hooks?.onAttempt?.(trace)
      if (!classified.retryable) {
        return { outcome: null, attempts, lastFailure }
      }
    } finally {
      releaseConcurrencySlot(candidate.id)
    }
  }

  return { outcome: null, attempts, lastFailure }
}
