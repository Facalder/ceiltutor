import { PROMPT_PLACEHOLDER_POLICY_DIRECTIVE } from '@/shared/prompts'
import type { LlmConfigDto, PromptConfigDto } from '../../types'

export function buildPromptLlmItems(llmList: LlmConfigDto[] | undefined) {
  return [
    { value: 'none', label: 'Ikuti Model Default Sistem' },
    ...(llmList ?? []).map((item) => ({ value: item.id, label: `${item.name} (${item.version})` }))
  ]
}

export function getInitialPromptState(prompt?: PromptConfigDto) {
  return {
    version: prompt?.version ?? 'prompt-v1',
    defaultLlmConfigId: prompt?.defaultLlmConfigId ?? 'none',
    stage1SystemPrompt: prompt?.stage1SystemPrompt ?? '',
    stage2TreatmentPrompt:
      prompt?.stage2TreatmentPrompt ??
      `Instruksi tutor debugging.\n\n${PROMPT_PLACEHOLDER_POLICY_DIRECTIVE}`,
    controlSystemPrompt: prompt?.controlSystemPrompt ?? '',
    isActive: prompt?.isActive ?? true
  }
}

export function buildPromptPayload(values: ReturnType<typeof getInitialPromptState>) {
  return {
    version: values.version.trim(),
    defaultLlmConfigId: values.defaultLlmConfigId === 'none' ? null : values.defaultLlmConfigId,
    stage1SystemPrompt: values.stage1SystemPrompt,
    stage2TreatmentPrompt: values.stage2TreatmentPrompt,
    controlSystemPrompt: values.controlSystemPrompt,
    isActive: values.isActive
  }
}
