const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

function hasUnsafeControlChars(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index)
    if (code <= 31 || code === 127) {
      return true
    }
  }
  return false
}

export function isSafeMarkdownHref(rawUrl: string): boolean {
  const trimmed = rawUrl.trim()
  if (!trimmed || hasUnsafeControlChars(trimmed)) {
    return false
  }
  if (trimmed.startsWith('#') || (trimmed.startsWith('/') && !trimmed.startsWith('//'))) {
    return true
  }
  try {
    const parsed = new URL(trimmed)
    return ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase())
  } catch {
    return false
  }
}

export function transformSafeMarkdownUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim()
  return isSafeMarkdownHref(trimmed) ? trimmed : ''
}

export function normalizeMarkdownOutput(markdown: string): string {
  return markdown.replace(/\r\n?/g, '\n').replace(/\n+$/g, '').trimEnd()
}
