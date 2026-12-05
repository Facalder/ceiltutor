import 'server-only'
import { ForbiddenError, NotFoundError } from '@/server/api/errors'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import { buildOffsetPage, clampPageLimit, type OffsetPageResult } from '@/server/db/pagination'
import { configsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import type { ExperimentGroup } from '@/shared/constants'
import type { ListStudentProblemsQuery, StudentProblemDto } from '@/shared/problems'
import { problemsConsentRepository } from './problems.consent.repository'
import { toStudentProblemDto } from './problems.mapper'
import { problemsRepository } from './problems.repository'
import type {
  ProblemActorContext,
  ProblemConsentProtocolSummary,
  ProblemRowRecord
} from './problems.types'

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
  cacheOps?: VersionedCacheOps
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
    clampLimit: clampPageLimit,
    cacheOps: defaultVersionedCacheOps
  }
}

export async function invalidateProblemsStudentCache(
  deps: Pick<ProblemsServiceDeps, 'cacheOps'>
): Promise<void> {
  await bumpVersionedCacheToken(CACHE_VERSION_KEYS.problemsStudent, deps.cacheOps)
}

export async function listStudentProblemsCached(
  deps: ProblemsServiceDeps,
  query: ListStudentProblemsQuery,
  limit: number,
  requestId: string | null
): Promise<OffsetPageResult<StudentProblemDto>> {
  const cached = await readThroughVersionedCache({
    versionKey: CACHE_VERSION_KEYS.problemsStudent,
    buildKey: (version) =>
      [
        'problems:student',
        version,
        'list',
        query.language ?? 'all',
        query.meetingNumber ?? 'all',
        `p${query.page}`,
        `l${limit}`
      ].join(':'),
    ops: deps.cacheOps,
    loader: async () => {
      const { rows, total } = await deps.repository.listProblemsPaginated(
        {
          page: query.page,
          limit,
          language: query.language,
          meetingNumber: query.meetingNumber,
          isActive: true,
          includeDeleted: false
        },
        undefined,
        requestId ?? undefined
      )
      return buildOffsetPage(rows.map(toStudentProblemDto), query.page, limit, total)
    }
  })

  if (cached) {
    return cached
  }
  return buildOffsetPage([], query.page, limit, 0)
}

export async function getStudentProblemByIdCached(
  deps: ProblemsServiceDeps,
  problemId: string,
  requestId: string | null
): Promise<StudentProblemDto> {
  const cached = await readThroughVersionedCache({
    versionKey: CACHE_VERSION_KEYS.problemsStudent,
    buildKey: (version) => `problems:student:${version}:detail:${problemId}`,
    ops: deps.cacheOps,
    loader: async () => {
      const found = await deps.repository.findProblemById(
        problemId,
        false,
        undefined,
        requestId ?? undefined
      )
      if (!found || !found.isActive) {
        return null
      }
      return toStudentProblemDto(found)
    }
  })

  if (!cached) {
    throw new NotFoundError('Paket soal tidak ditemukan')
  }
  return cached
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

  const protocol = await readThroughVersionedCache<ProblemConsentProtocolSummary>({
    versionKey: CACHE_VERSION_KEYS.consentProtocol,
    buildKey: (version) => `consent:protocol:${version}:problems:${boundProtocolId ?? 'default'}`,
    ops: deps.cacheOps,
    loader: async () => {
      const boundProtocol = boundProtocolId
        ? await deps.consentRepository.findConsentProtocolById(
            boundProtocolId,
            undefined,
            actor.requestId ?? undefined
          )
        : null
      return (
        boundProtocol ??
        (await deps.consentRepository.findActiveConsentProtocol(
          undefined,
          actor.requestId ?? undefined
        ))
      )
    }
  })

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
