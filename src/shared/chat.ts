import { z } from 'zod'
import { getPublicEnv } from '@/shared/env'

export const sendChatMessageSchema = z
  .object({
    sessionId: z.string().uuid('ID sesi tutor tidak valid'),
    message: z.string().trim().min(1, 'Pesan tidak boleh kosong')
  })
  .superRefine((data, ctx) => {
    const maxLen = getPublicEnv().NEXT_PUBLIC_MAX_STUDENT_MESSAGE_LENGTH
    if (data.message.length > maxLen) {
      ctx.addIssue({
        code: 'custom',
        path: ['message'],
        message: `Pesan mahasiswa maksimal ${maxLen} karakter`
      })
    }
  })

export type SendChatMessageInput = z.infer<typeof sendChatMessageSchema>

export interface ChatTurnResponseDto {
  turnId: string
  tutorResponse: string
  createdAt: string
}
