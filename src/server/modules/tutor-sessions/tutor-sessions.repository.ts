import 'server-only'
import { and, asc, desc, eq, isNull, sql, type SQL } from 'drizzle-orm'
import { type DbExecutor, getDb } from '@/server/db'
import { measureDbQuery } from '@/server/db/query-guard'
import { chatTurns, labSessions, problems, tutorSessions } from '@/server/db/schema'
import type { SessionStatus } from '@/shared/constants'
import type {
  InsertTutorSessionRowInput,
  TutorSessionLabGateRecord,
  TutorSessionListRow,
  TutorSessionProblemRecord,
  TutorSessionRowRecord,
  TutorSessionTurnRow,
  TutorSessionWithProblemRow
} from './tutor-sessions.types'

const TUTOR_SESSION_SELECT_FIELDS = {
  id: tutorSessions.id,
  userId: tutorSessions.userId,
  problemId: tutorSessions.problemId,
  labSessionId: tutorSessions.labSessionId,
  policyConfigId: tutorSessions.policyConfigId,
  promptConfigId: tutorSessions.promptConfigId,
  problemVersion: tutorSessions.problemVersion,
  condition: tutorSessions.condition,
  language: tutorSessions.language,
  meetingNumber: tutorSessions.meetingNumber,
  currentCeiling: tutorSessions.currentCeiling,
  cumulativeEvidence: tutorSessions.cumulativeEvidence,
  turnCount: tutorSessions.turnCount,
  status: tutorSessions.status,
  startedAt: tutorSessions.startedAt,
  lastActivityAt: tutorSessions.lastActivityAt,
  endedAt: tutorSessions.endedAt,
  deletedAt: tutorSessions.deletedAt
}

const PROBLEM_SAFE_SELECT_FIELDS = {
  id: problems.id,
  code: problems.code,
  version: problems.version,
  title: problems.title,
  language: problems.language,
  meetingNumber: problems.meetingNumber,
  topic: problems.topic,
  bugCategory: problems.bugCategory,
  description: problems.description,
  starterCode: problems.starterCode,
  testCases: problems.testCases
}

export interface ListOwnTutorSessionsFilter {
  userId: string
  page: number
  limit: number
  status?: SessionStatus
  meetingNumber?: number
}

function buildOwnSessionsWhereClause(filter: ListOwnTutorSessionsFilter): SQL {
  const conditions: SQL[] = [
    eq(tutorSessions.userId, filter.userId),
    isNull(tutorSessions.deletedAt)
  ]
  if (filter.status !== undefined) {
    conditions.push(eq(tutorSessions.status, filter.status))
  }
  if (filter.meetingNumber !== undefined) {
    conditions.push(eq(tutorSessions.meetingNumber, filter.meetingNumber))
  }
  return and(...conditions)!
}

export const tutorSessionsRepository = {
  async listOwnSessionsPaginated(
    filter: ListOwnTutorSessionsFilter,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<{ rows: TutorSessionListRow[]; total: number }> {
    const whereClause = buildOwnSessionsWhereClause(filter)
    const offset = (filter.page - 1) * filter.limit

    const [rows, countRows] = await Promise.all([
      measureDbQuery(
        'tutorSessions.listOwnPaginated.rows',
        () =>
          executor
            .select({
              ...TUTOR_SESSION_SELECT_FIELDS,
              problemCode: problems.code,
              problemTitle: problems.title
            })
            .from(tutorSessions)
            .innerJoin(problems, eq(tutorSessions.problemId, problems.id))
            .where(whereClause)
            .orderBy(desc(tutorSessions.lastActivityAt), asc(tutorSessions.id))
            .limit(filter.limit)
            .offset(offset),
        { requestId }
      ),
      measureDbQuery(
        'tutorSessions.listOwnPaginated.count',
        () =>
          executor
            .select({ count: sql<number>`count(*)::int` })
            .from(tutorSessions)
            .where(whereClause),
        { requestId }
      )
    ])

    return { rows, total: countRows[0]?.count ?? 0 }
  },

  async findOwnedSessionWithProblem(
    sessionId: string,
    userId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionWithProblemRow | null> {
    const rows = await measureDbQuery(
      'tutorSessions.findOwnedWithProblem',
      () =>
        executor
          .select({
            session: TUTOR_SESSION_SELECT_FIELDS,
            problem: PROBLEM_SAFE_SELECT_FIELDS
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

  async findOwnedSessionByProblem(
    userId: string,
    problemId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionRowRecord | null> {
    const rows = await measureDbQuery(
      'tutorSessions.findOwnedByProblem',
      () =>
        executor
          .select(TUTOR_SESSION_SELECT_FIELDS)
          .from(tutorSessions)
          .where(
            and(
              eq(tutorSessions.userId, userId),
              eq(tutorSessions.problemId, problemId),
              isNull(tutorSessions.deletedAt)
            )
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findActiveProblemForSession(
    problemId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionProblemRecord | null> {
    const rows = await measureDbQuery(
      'tutorSessions.findActiveProblem',
      () =>
        executor
          .select(PROBLEM_SAFE_SELECT_FIELDS)
          .from(problems)
          .where(
            and(eq(problems.id, problemId), eq(problems.isActive, true), isNull(problems.deletedAt))
          )
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async findLabSessionGateById(
    labSessionId: string,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionLabGateRecord | null> {
    const rows = await measureDbQuery(
      'tutorSessions.findLabSessionGateById',
      () =>
        executor
          .select({
            id: labSessions.id,
            meetingNumber: labSessions.meetingNumber,
            isActive: labSessions.isActive,
            startsAt: labSessions.startsAt,
            endsAt: labSessions.endsAt
          })
          .from(labSessions)
          .where(and(eq(labSessions.id, labSessionId), isNull(labSessions.deletedAt)))
          .limit(1),
      { requestId }
    )
    return rows[0] ?? null
  },

  async listSessionTurns(
    sessionId: string,
    limit: number,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionTurnRow[]> {
    return await measureDbQuery(
      'tutorSessions.listSessionTurns',
      () =>
        executor
          .select({
            id: chatTurns.id,
            turnIndex: chatTurns.turnIndex,
            studentMessage: chatTurns.studentMessage,
            tutorResponse: chatTurns.tutorResponse,
            createdAt: chatTurns.createdAt
          })
          .from(chatTurns)
          .where(eq(chatTurns.sessionId, sessionId))
          .orderBy(asc(chatTurns.turnIndex))
          .limit(limit),
      { requestId }
    )
  },

  async insertTutorSession(
    input: InsertTutorSessionRowInput,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionRowRecord> {
    const rows = await measureDbQuery(
      'tutorSessions.insert',
      () => executor.insert(tutorSessions).values(input).returning(TUTOR_SESSION_SELECT_FIELDS),
      { requestId }
    )
    return rows[0]!
  },

  async completeOwnedSession(
    sessionId: string,
    userId: string,
    endedAt: Date,
    executor: DbExecutor = getDb(),
    requestId?: string
  ): Promise<TutorSessionRowRecord | null> {
    const rows = await measureDbQuery(
      'tutorSessions.complete',
      () =>
        executor
          .update(tutorSessions)
          .set({
            status: 'completed',
            endedAt,
            lastActivityAt: endedAt
          })
          .where(
            and(
              eq(tutorSessions.id, sessionId),
              eq(tutorSessions.userId, userId),
              eq(tutorSessions.status, 'active'),
              isNull(tutorSessions.deletedAt)
            )
          )
          .returning(TUTOR_SESSION_SELECT_FIELDS),
      { requestId }
    )
    return rows[0] ?? null
  }
}
