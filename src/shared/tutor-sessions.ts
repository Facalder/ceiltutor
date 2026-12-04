import { z } from 'zod'
import { type ProgrammingLanguage, SESSION_STATUSES, type SessionStatus } from '@/shared/constants'
import type { StudentProblemDto } from '@/shared/problems'
import {
  meetingNumberSchema,
  offsetPageQuerySchema,
  optionalReasonSchema
} from '@/shared/zod-helpers'

const optionalPositiveIntQuery = z.coerce.number().int().min(1).optional()

export const tutorSessionIdParamSchema = z.object({
  sessionId: z.string().uuid('ID sesi tutor tidak valid')
})

export const createTutorSessionSchema = z.object({
  problemId: z.string().uuid('ID paket soal tidak valid')
})

export const listOwnTutorSessionsQuerySchema = z.object({
  page: offsetPageQuerySchema,
  limit: optionalPositiveIntQuery,
  status: z.enum(SESSION_STATUSES).optional(),
  meetingNumber: meetingNumberSchema.optional()
})

export const completeTutorSessionSchema = z.object({
  reason: optionalReasonSchema
})

export type CreateTutorSessionInput = z.infer<typeof createTutorSessionSchema>
export type ListOwnTutorSessionsQuery = z.infer<typeof listOwnTutorSessionsQuerySchema>
export type CompleteTutorSessionInput = z.infer<typeof completeTutorSessionSchema>

export interface StudentTutorSessionSummaryDto {
  id: string
  problemId: string
  problemCode: string
  problemVersion: string
  problemTitle: string
  language: ProgrammingLanguage
  meetingNumber: number
  status: SessionStatus
  turnCount: number
  startedAt: string
  lastActivityAt: string
  endedAt: string | null
}

export interface StudentChatTurnDto {
  turnId: string
  turnIndex: number
  studentMessage: string
  tutorResponse: string
  createdAt: string
}

export interface StudentTutorSessionDetailDto {
  session: StudentTutorSessionSummaryDto
  problem: StudentProblemDto
  turns: StudentChatTurnDto[]
}
