import 'server-only'

const MAX_REDACTION_DEPTH = 8
const SENSITIVE_KEY_PATTERN =
  /(pass|pin|secret|token|otp|hash|api_?key|private_?key|auth|cookie|session|jwt|bearer|salt|credential)/i

export function redactSensitiveValue(
  value: unknown,
  seen = new WeakSet<object>(),
  depth = 0
): unknown {
  if (value instanceof Date) {
    return value.toISOString()
  }
  if (value === null || typeof value !== 'object') {
    return value
  }
  if (depth >= MAX_REDACTION_DEPTH) {
    return '[REDACTED_MAX_DEPTH]'
  }
  if (seen.has(value)) {
    return '[REDACTED_CIRCULAR]'
  }
  seen.add(value)
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveValue(item, seen, depth + 1))
  }
  const output: Record<string, unknown> = {}
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    output[key] = SENSITIVE_KEY_PATTERN.test(key)
      ? '[REDACTED]'
      : redactSensitiveValue(val, seen, depth + 1)
  }
  return output
}

export function toRedactedJsonSnapshot(row: Record<string, unknown>): Record<string, unknown> {
  return redactSensitiveValue(row) as Record<string, unknown>
}
