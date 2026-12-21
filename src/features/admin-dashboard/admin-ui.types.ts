import type { AdminUserDto, ProgrammingLanguage } from './types'

export interface ProtocolChecklistRow {
  id: string
  label: string
  href: string
  isLoading: boolean
  isError: boolean
  activeLabel: string | null
  isFrozen: boolean
}

export type UserRowAction =
  | { type: 'edit'; user: AdminUserDto }
  | { type: 'role'; user: AdminUserDto }
  | { type: 'group'; user: AdminUserDto }
  | { type: 'ban'; user: AdminUserDto }
  | { type: 'unban'; user: AdminUserDto }
  | { type: 'reset-pin'; user: AdminUserDto }
  | { type: 'reset-password'; user: AdminUserDto }
  | { type: 'revoke-sessions'; user: AdminUserDto }
  | { type: 'soft-delete'; user: AdminUserDto }
  | { type: 'restore'; user: AdminUserDto }

export type UserAccountSheetMode =
  | { type: 'create' }
  | { type: 'edit'; user: AdminUserDto }
  | { type: 'role'; user: AdminUserDto }
  | { type: 'group'; user: AdminUserDto }

export type UserSecuritySheetMode =
  | { type: 'ban'; user: AdminUserDto }
  | { type: 'reset-pin'; user: AdminUserDto }
  | { type: 'reset-password'; user: AdminUserDto }

export interface ProblemMetadataValues {
  code: string
  version: string
  title: string
  language: ProgrammingLanguage
  meetingNumber: string
  topic: string
  bugCategory: string
  description: string
  referenceFaultLocation: string
  isActive: boolean
}

export interface BulkStudentDraftRow {
  key: string
  name: string
  email: string
  nim: string
  experimentGroup: string
  initialPin: string
}

export interface LlmFormValues {
  name: string
  version: string
  modelId: string
  apiKeyEnvKey: string
  temperature: string
  topP: string
  maxOutputTokens: string
  timeoutMs: string
  maxConcurrency: string
  priority: string
  thinkingLevel: string
  thinkingBudget: string
  structuredOutputs: boolean
  isActive: boolean
}
