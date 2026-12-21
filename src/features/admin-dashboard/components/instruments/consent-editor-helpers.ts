import type { AdminConsentProtocolDto } from '../../types'

export function getInitialConsentState(protocol?: AdminConsentProtocolDto) {
  return {
    version: protocol?.version ?? 'consent-v1',
    title: protocol?.title ?? '',
    contentMarkdown: protocol?.contentMarkdown ?? '',
    isActive: protocol?.isActive ?? true
  }
}

export function buildConsentPayload(values: ReturnType<typeof getInitialConsentState>) {
  return {
    version: values.version.trim(),
    title: values.title.trim(),
    contentMarkdown: values.contentMarkdown,
    isActive: values.isActive
  }
}
