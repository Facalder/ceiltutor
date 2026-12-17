import 'server-only'
import type { chatTurns, problems, tutorSessions } from '@/server/db/schema'
import type { CachedPromptConfigRecord } from '@/server/modules/prompts/prompts.types'

export type ChatSessionContextRow = Pick<
  typeof tutorSessions.$inferSelect,
  | 'id'
  | 'userId'
  | 'problemId'
  | 'labSessionId'
  | 'policyConfigId'
  | 'promptConfigId'
  | 'condition'
  | 'currentCeiling'
  | 'cumulativeEvidence'
  | 'turnCount'
  | 'status'
> & {
  problemTitle: (typeof problems.$inferSelect)['title']
  problemLanguage: (typeof problems.$inferSelect)['language']
  problemDescription: (typeof problems.$inferSelect)['description']
  problemStarterCode: (typeof problems.$inferSelect)['starterCode']
}

export type ChatHistoryTurnRow = Pick<
  typeof chatTurns.$inferSelect,
  'turnIndex' | 'studentMessage' | 'tutorResponse'
>

export type CommitChatTurnInput = Omit<
  typeof chatTurns.$inferInsert,
  'id' | 'blindCode' | 'createdAt'
>

export type CommittedChatTurnRow = Pick<typeof chatTurns.$inferSelect, 'id' | 'createdAt'>

export type ChatPromptRecord = Omit<CachedPromptConfigRecord, 'isActive'>
