import 'server-only'
import type { PromptConfigDto } from '@/shared/prompts'
import type { PromptConfigRowRecord } from './prompts.types'

export function toPromptConfigDto(row: PromptConfigRowRecord): PromptConfigDto {
  return {
    id: row.id,
    version: row.version,
    defaultLlmConfigId: row.defaultLlmConfigId,
    stage1SystemPrompt: row.stage1SystemPrompt,
    stage2TreatmentPrompt: row.stage2TreatmentPrompt,
    controlSystemPrompt: row.controlSystemPrompt,
    isActive: row.isActive,
    isFrozen: row.isFrozen,
    frozenAt: row.frozenAt ? row.frozenAt.toISOString() : null,
    deletedAt: row.deletedAt ? row.deletedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  }
}
