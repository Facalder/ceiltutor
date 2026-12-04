import 'server-only'
import { ForbiddenError, NotFoundError } from '@/server/api/errors'
import { type DbTransaction, getDb } from '@/server/db'
import { clampPageLimit } from '@/server/db/pagination'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import type { ExperimentGroup } from '@/shared/constants'
import { problemsConsentRepository } from './problems.consent.repository'
import { problemsRepository } from './problems.repository'
import type { ProblemActorContext, ProblemRowRecord } from './problems.types'

export interface ProblemsServiceDeps {
  repository: typeof problemsRepository
  consentRepository: typeof problemsConsentRepository
  resolveEffectiveConsentProtocolId: (context: {
    labSessionId: string | null
    condition: ExperimentGroup
    requestId: string | null
  }) => Promise<string | null>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
}

async function defaultResolveEffectiveConsentProtocolId(context: {
  labSessionId: string | null
  condition: ExperimentGroup
  requestId: string | null
}): Promise<string | null> {
  try {
    const resolved = await configsBindingsService.resolveEffectivePolicy(
      {
        labSessionId: context.labSessionId,
        condition: context.condition
      },
      context.requestId
    )
    return resolved.consentProtocolId
  } catch (error) {
    if (error instanceof NotFoundError) {
      return null
    }
    throw error
  }
}

export function getDefaultProblemsServiceDeps(): ProblemsServiceDeps {
  return {
    repository: problemsRepository,
    consentRepository: problemsConsentRepository,
    resolveEffectiveConsentProtocolId: defaultResolveEffectiveConsentProtocolId,
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit
  }
}

export async function requireProblemRecord(
  deps: ProblemsServiceDeps,
  problemId: string,
  requestId: string | null
): Promise<ProblemRowRecord> {
  const row = await deps.repository.findProblemById(
    problemId,
    false,
    undefined,
    requestId ?? undefined
  )
  if (!row) {
    throw new NotFoundError('Paket soal tidak ditemukan')
  }
  return row
}

export async function assertStudentHasAcceptedConsentForProblems(
  deps: ProblemsServiceDeps,
  actor: ProblemActorContext
): Promise<void> {
  if (actor.actorRole !== 'student') {
    return
  }

  const candidate = await deps.consentRepository.findStudentExperimentGroup(
    actor.actorId,
    undefined,
    actor.requestId ?? undefined
  )
  if (!candidate || !candidate.experimentGroup) {
    throw new ForbiddenError('Kelompok eksperimen peserta belum ditetapkan')
  }

  const boundProtocolId = await deps.resolveEffectiveConsentProtocolId({
    labSessionId: actor.labSessionId,
    condition: candidate.experimentGroup,
    requestId: actor.requestId
  })

  const boundProtocol = boundProtocolId
    ? await deps.consentRepository.findConsentProtocolById(
        boundProtocolId,
        undefined,
        actor.requestId ?? undefined
      )
    : null
  const protocol =
    boundProtocol ??
    (await deps.consentRepository.findActiveConsentProtocol(
      undefined,
      actor.requestId ?? undefined
    ))

  if (!protocol) {
    throw new ForbiddenError('Protokol informed consent aktif belum tersedia')
  }

  const accepted = await deps.consentRepository.hasAcceptedConsentRecord(
    actor.actorId,
    protocol.version,
    undefined,
    actor.requestId ?? undefined,
    protocol.id
  )
  if (!accepted) {
    throw new ForbiddenError('Anda wajib menyetujui informed consent sebelum mengakses paket soal')
  }
}

export async function recordProblemAudit(
  deps: ProblemsServiceDeps,
  tx: DbTransaction,
  actor: ProblemActorContext,
  details: {
    action: string
    entityId: string
    beforeState: Record<string, unknown> | null
    afterState: Record<string, unknown> | null
    reason?: string | null
  }
): Promise<void> {
  await deps.repository.insertProblemAuditLog(
    {
      actorId: actor.actorId,
      actorRole: actor.actorRole,
      action: details.action,
      entityId: details.entityId,
      beforeState: details.beforeState,
      afterState: details.afterState,
      reason: details.reason ?? null,
      requestId: actor.requestId,
      ipAddress: actor.ipAddress,
      userAgent: actor.userAgent
    },
    tx,
    actor.requestId ?? undefined
  )
}
