import 'server-only'
import type { StudentProblemDto } from '@/shared/problems'
import type {
  StudentChatTurnDto,
  StudentTutorSessionDetailDto,
  StudentTutorSessionSummaryDto
} from '@/shared/tutor-sessions'
import type {
  TutorSessionListRow,
  TutorSessionProblemRecord,
  TutorSessionRowRecord,
  TutorSessionTurnRow
} from './tutor-sessions.types'

export function toStudentTutorSessionProblemDto(row: TutorSessionProblemRecord): StudentProblemDto {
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
    testCases: row.testCases.map((tc) => ({
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: tc.actualOutput
    }))
  }
}

export function toStudentTutorSessionSummaryDto(
  row: TutorSessionRowRecord,
  problemMeta: { code: string; title: string }
): StudentTutorSessionSummaryDto {
  return {
    id: row.id,
    problemId: row.problemId,
    problemCode: problemMeta.code,
    problemVersion: row.problemVersion,
    problemTitle: problemMeta.title,
    language: row.language,
    meetingNumber: row.meetingNumber,
    status: row.status,
    turnCount: row.turnCount,
    startedAt: row.startedAt.toISOString(),
    lastActivityAt: row.lastActivityAt.toISOString(),
    endedAt: row.endedAt ? row.endedAt.toISOString() : null
  }
}

export function toStudentTutorSessionListSummaryDto(
  row: TutorSessionListRow
): StudentTutorSessionSummaryDto {
  return toStudentTutorSessionSummaryDto(row, {
    code: row.problemCode,
    title: row.problemTitle
  })
}

export function toStudentChatTurnDto(row: TutorSessionTurnRow): StudentChatTurnDto {
  return {
    turnId: row.id,
    turnIndex: row.turnIndex,
    studentMessage: row.studentMessage,
    tutorResponse: row.tutorResponse,
    createdAt: row.createdAt.toISOString()
  }
}

export function toStudentTutorSessionDetailDto(params: {
  session: TutorSessionRowRecord
  problem: TutorSessionProblemRecord
  turns: TutorSessionTurnRow[]
}): StudentTutorSessionDetailDto {
  return {
    session: toStudentTutorSessionSummaryDto(params.session, {
      code: params.problem.code,
      title: params.problem.title
    }),
    problem: toStudentTutorSessionProblemDto(params.problem),
    turns: params.turns.map(toStudentChatTurnDto)
  }
}
