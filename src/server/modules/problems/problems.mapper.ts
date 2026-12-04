import 'server-only'
import type { AdminProblemDto, StudentProblemDto } from '@/shared/problems'
import type { ProblemRowRecord } from './problems.types'

export function toStudentProblemDto(row: ProblemRowRecord): StudentProblemDto {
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

export function toAdminProblemDto(row: ProblemRowRecord): AdminProblemDto {
  return {
    ...toStudentProblemDto(row),
    referenceFaultLocation: row.referenceFaultLocation,
    referenceSolution: row.referenceSolution,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}
