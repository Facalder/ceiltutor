import type { LlmFormValues } from '../../admin-ui.types'
import type { LlmConfigDto, LlmThinkingLevel } from '../../types'

export function mapLlmToFormValues(llm?: LlmConfigDto): LlmFormValues {
  return {
    name: llm?.name ?? '',
    version: llm?.version ?? 'v1.0.0',
    modelId: llm?.modelId ?? 'gemini-2.5-flash',
    apiKeyEnvKey: llm?.apiKeyEnvKey ?? 'GEMINI_API_KEY',
    temperature: llm ? String(llm.temperature) : '0.2',
    topP: llm ? String(llm.topP) : '0.95',
    maxOutputTokens: llm
      ? llm.maxOutputTokens === null
        ? ''
        : String(llm.maxOutputTokens)
      : '2048',
    timeoutMs: llm ? String(llm.timeoutMs) : '20000',
    maxConcurrency: llm ? String(llm.maxConcurrency) : '10',
    priority: llm ? String(llm.priority) : '100',
    thinkingLevel: llm?.extraParams?.thinkingLevel ?? 'none',
    thinkingBudget:
      llm?.extraParams?.thinkingBudget === undefined ? '' : String(llm.extraParams.thinkingBudget),
    structuredOutputs: llm?.extraParams?.structuredOutputs ?? true,
    isActive: llm?.isActive ?? true
  }
}

export function buildLlmPayload(values: LlmFormValues) {
  return {
    name: values.name.trim(),
    version: values.version.trim(),
    provider: 'google_gemini' as const,
    modelId: values.modelId.trim(),
    apiKeyEnvKey: values.apiKeyEnvKey.trim(),
    temperature: Number(values.temperature),
    topP: Number(values.topP),
    maxOutputTokens: values.maxOutputTokens.trim() ? Number(values.maxOutputTokens) : null,
    timeoutMs: Number(values.timeoutMs),
    maxConcurrency: Number(values.maxConcurrency),
    priority: Number(values.priority),
    extraParams: {
      structuredOutputs: values.structuredOutputs,
      thinkingLevel:
        values.thinkingLevel === 'none' ? undefined : (values.thinkingLevel as LlmThinkingLevel),
      thinkingBudget: values.thinkingBudget.trim() ? Number(values.thinkingBudget) : undefined
    },
    isActive: values.isActive
  }
}
