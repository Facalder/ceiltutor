import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import {
  bumpVersionedCacheToken,
  CACHE_VERSION_KEYS,
  defaultVersionedCacheOps,
  readThroughVersionedCache,
  type VersionedCacheOps
} from '@/server/cache/versioned'
import { type DbTransaction, getDb } from '@/server/db'
import { insertAuditLog } from '@/server/db/audit'
import { buildOffsetPage, clampPageLimit, type OffsetPageResult } from '@/server/db/pagination'
import { consentStudentService } from '@/server/modules/consent/consent.student.service'
import type {
  AdminProblemDto,
  ListStudentProblemsQuery,
  StudentProblemDto
} from '@/shared/problems'
import { problemsRepository } from './problems.repository'
import type { ProblemRowRecord, StudentProblemSource } from './problems.types'

export interface ProblemsServiceDeps {
  repository: typeof problemsRepository
  recordAuditLog: typeof insertAuditLog
  assertStudentHasAcceptedConsent: (params: {
    userId: string
    labSessionId: string | null
    requestId: string | null
  }) => Promise<unknown>
  runInTransaction: <T>(fn: (tx: DbTransaction) => Promise<T>) => Promise<T>
  now: () => Date
  clampLimit: (requestedLimit?: number) => number
  cacheOps?: VersionedCacheOps
}

export function getDefaultProblemsServiceDeps(): ProblemsServiceDeps {
  return {
    repository: problemsRepository,
    recordAuditLog: insertAuditLog,
    assertStudentHasAcceptedConsent: (params) =>
      consentStudentService.assertStudentHasAcceptedConsent(params),
    runInTransaction: (fn) => getDb().transaction(fn),
    now: () => new Date(),
    clampLimit: clampPageLimit,
    cacheOps: defaultVersionedCacheOps
  }
}

export function toStudentProblemDto(row: StudentProblemSource): StudentProblemDto {
  return {
    id: row.id,
    code: row.code,
    version: row.version,
    title: row.title,
    language: row.language,
    meetingNumber: row.meetingNumber,
    topic: row.topic,
    bugCategory: row.bugCategory,
    description: row.description,
    starterCode: row.starterCode,
    testCases: row.testCases
  }
}

export function toAdminProblemDto(row: ProblemRowRecord): AdminProblemDto {
  return {
    ...toStudentProblemDto(row),
    referenceFaultLocation: row.referenceFaultLocation,
    referenceSolution: row.referenceSolution,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt?.toISOString() ?? null,
    deletedAt: row.deletedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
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

  return cached ?? buildOffsetPage([], query.page, limit, 0)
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

export async function ensureStudentConsent(
  deps: ProblemsServiceDeps,
  actor: RequestActorContext
): Promise<void> {
  if (actor.actorRole !== 'student') {
    return
  }
  await deps.assertStudentHasAcceptedConsent({
    userId: actor.actorId,
    labSessionId: actor.labSessionId ?? null,
    requestId: actor.requestId ?? null
  })
}
