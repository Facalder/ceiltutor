import type { ConfigBindingDto } from '../../types'
import type { BindingFormValues } from './configs-ui.types'

export function parseBindingExtraOverrides(rawJson: string): {
  parsed: Record<string, unknown> | null
  invalid: boolean
} {
  if (!rawJson.trim()) {
    return { parsed: null, invalid: false }
  }
  try {
    return { parsed: JSON.parse(rawJson) as Record<string, unknown>, invalid: false }
  } catch {
    return { parsed: null, invalid: true }
  }
}

export function buildBindingSubmitPayload(values: BindingFormValues) {
  const { parsed, invalid } = parseBindingExtraOverrides(values.extraOverridesJson)
  return {
    invalidOverrides: invalid,
    payload: {
      name: values.name.trim(),
      scopeType: values.scopeType,
      scopeTargetId: values.scopeType === 'global' ? null : values.scopeTargetId.trim() || null,
      targetCondition:
        values.targetCondition === 'all'
          ? null
          : (values.targetCondition as ConfigBindingDto['targetCondition']),
      policyConfigId: values.policyConfigId === 'none' ? null : values.policyConfigId,
      promptConfigId: values.promptConfigId === 'none' ? null : values.promptConfigId,
      llmConfigId: values.llmConfigId === 'none' ? null : values.llmConfigId,
      tamInstrumentId: values.tamInstrumentId === 'none' ? null : values.tamInstrumentId,
      consentProtocolId: values.consentProtocolId === 'none' ? null : values.consentProtocolId,
      extraOverrides: parsed,
      priority: Number(values.priority) || 0,
      isActive: values.isActive
    }
  }
}

export function mapBindingToValues(binding?: ConfigBindingDto): BindingFormValues {
  if (!binding) {
    return {
      name: '',
      scopeType: 'global',
      scopeTargetId: '',
      targetCondition: 'all',
      policyConfigId: 'none',
      promptConfigId: 'none',
      llmConfigId: 'none',
      tamInstrumentId: 'none',
      consentProtocolId: 'none',
      priority: '0',
      extraOverridesJson: '',
      isActive: true
    }
  }
  return {
    name: binding.name,
    scopeType: binding.scopeType,
    scopeTargetId: binding.scopeTargetId ?? '',
    targetCondition: binding.targetCondition ?? 'all',
    policyConfigId: binding.policyConfigId ?? 'none',
    promptConfigId: binding.promptConfigId ?? 'none',
    llmConfigId: binding.llmConfigId ?? 'none',
    tamInstrumentId: binding.tamInstrumentId ?? 'none',
    consentProtocolId: binding.consentProtocolId ?? 'none',
    priority: String(binding.priority),
    extraOverridesJson: binding.extraOverrides
      ? JSON.stringify(binding.extraOverrides, null, 2)
      : '',
    isActive: binding.isActive
  }
}

export function buildBindingOptions<T extends { id: string }>(
  items: T[] | undefined,
  formatLabel: (item: T) => string
) {
  return [
    { value: 'none', label: 'Ikuti Fallback (Tidak Dipilih)' },
    ...(items ?? []).map((item) => ({ value: item.id, label: formatLabel(item) }))
  ]
}
