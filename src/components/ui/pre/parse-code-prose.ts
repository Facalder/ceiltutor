export type CodeProseInline = { type: 'text'; content: string } | { type: 'code'; content: string }

export type CodeProseBlock =
  | { type: 'paragraph'; inlines: CodeProseInline[] }
  | { type: 'code-block'; language: string; code: string }

const FENCE_OPEN_PATTERN = /^\s*```([^\s`]*)\s*$/
const FENCE_CLOSE_PATTERN = /^\s*```\s*$/

export function parseInlineCodeSegments(text: string): CodeProseInline[] {
  const segments: CodeProseInline[] = []
  let cursor = 0

  while (cursor < text.length) {
    const openIndex = text.indexOf('`', cursor)
    if (openIndex === -1) {
      segments.push({ type: 'text', content: text.slice(cursor) })
      break
    }

    const closeIndex = text.indexOf('`', openIndex + 1)
    if (closeIndex === -1) {
      segments.push({ type: 'text', content: text.slice(cursor) })
      break
    }

    if (openIndex > cursor) {
      segments.push({ type: 'text', content: text.slice(cursor, openIndex) })
    }

    const codeContent = text.slice(openIndex + 1, closeIndex)
    if (codeContent.length > 0) {
      segments.push({ type: 'code', content: codeContent })
    } else {
      segments.push({ type: 'text', content: '``' })
    }

    cursor = closeIndex + 1
  }

  return segments
}

function flushParagraphLines(lines: string[], blocks: CodeProseBlock[]): void {
  if (lines.length === 0) {
    return
  }
  const paragraphs = lines.join('\n').split(/\n{2,}/)
  for (const paragraph of paragraphs) {
    const trimmed = paragraph.trim()
    if (trimmed.length > 0) {
      blocks.push({ type: 'paragraph', inlines: parseInlineCodeSegments(trimmed) })
    }
  }
  lines.length = 0
}

export function parseCodeProse(input: string): CodeProseBlock[] {
  if (!input.trim()) {
    return []
  }

  const lines = input.replace(/\r\n?/g, '\n').split('\n')
  const blocks: CodeProseBlock[] = []
  const textBuffer: string[] = []
  let activeFenceLang: string | null = null
  let codeBuffer: string[] = []

  for (const line of lines) {
    if (activeFenceLang !== null) {
      if (FENCE_CLOSE_PATTERN.test(line)) {
        blocks.push({
          type: 'code-block',
          language: activeFenceLang,
          code: codeBuffer.join('\n')
        })
        activeFenceLang = null
        codeBuffer = []
        continue
      }
      codeBuffer.push(line)
      continue
    }

    const openMatch = line.match(FENCE_OPEN_PATTERN)
    if (openMatch) {
      flushParagraphLines(textBuffer, blocks)
      activeFenceLang = openMatch[1]?.trim() ?? ''
      codeBuffer = []
      continue
    }

    textBuffer.push(line)
  }

  if (activeFenceLang !== null) {
    blocks.push({
      type: 'code-block',
      language: activeFenceLang,
      code: codeBuffer.join('\n')
    })
  } else {
    flushParagraphLines(textBuffer, blocks)
  }

  return blocks
}
