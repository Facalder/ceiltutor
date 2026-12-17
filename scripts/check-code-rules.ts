import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { checkBackendPatternRules } from './backend-pattern-rules'
import { checkComplexityRules } from './complexity-rules'
import { checkFrontendPatternRules } from './frontend-pattern-rules'

const MAX_LINES_PER_FILE = 300
const SCAN_DIRS = ['src', 'tests', 'scripts']
const ROOT_TS_FILES = [
  'commitlint.config.ts',
  'drizzle.config.ts',
  'next.config.ts',
  'playwright.config.ts',
  'vitest.config.ts',
  'vitest.db.config.ts'
]
const CODE_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'])

function collectCodeFiles(dir: string): string[] {
  const results: string[] = []
  let entries: string[]
  try {
    entries = readdirSync(dir)
  } catch {
    return results
  }

  for (const entry of entries) {
    const fullPath = path.join(dir, entry)
    const stat = statSync(fullPath)
    if (stat.isDirectory()) {
      results.push(...collectCodeFiles(fullPath))
      continue
    }
    if (CODE_EXTENSIONS.has(path.extname(fullPath))) {
      results.push(fullPath)
    }
  }
  return results
}

function findFirstCommentLine(filePath: string, content: string): number | null {
  const isJsx = filePath.endsWith('.tsx') || filePath.endsWith('.jsx')
  const variant = isJsx ? ts.LanguageVariant.JSX : ts.LanguageVariant.Standard
  const scanner = ts.createScanner(ts.ScriptTarget.Latest, false, variant, content)

  while (true) {
    const token = scanner.scan()
    if (token === ts.SyntaxKind.EndOfFileToken) {
      return null
    }
    if (
      token === ts.SyntaxKind.SingleLineCommentTrivia ||
      token === ts.SyntaxKind.MultiLineCommentTrivia
    ) {
      const startPos = scanner.getTokenPos()
      return content.slice(0, startPos).split('\n').length
    }
  }
}

function runChecks(): void {
  const violations: string[] = []
  const files = [...SCAN_DIRS.flatMap(collectCodeFiles), ...ROOT_TS_FILES]

  for (const filePath of files) {
    const content = readFileSync(filePath, 'utf8')
    const lines = content.split('\n')

    if (lines.length > MAX_LINES_PER_FILE) {
      violations.push(
        `${filePath}: melebihi batas ${MAX_LINES_PER_FILE} LOC (${lines.length} baris)`
      )
    }

    const commentLine = findFirstCommentLine(filePath, content)
    if (commentLine !== null) {
      violations.push(
        `${filePath}:${commentLine}: terdeteksi komentar kode (dilarang zero-comments)`
      )
    }

    const normalized = filePath.split(path.sep).join('/')
    if (normalized.startsWith('src/server/') && lines[0]?.trim() !== "import 'server-only'") {
      violations.push(`${filePath}:1: file di src/server/ wajib diawali import 'server-only'`)
    }

    violations.push(...checkBackendPatternRules(normalized, content))
    violations.push(...checkFrontendPatternRules(normalized, content))
    violations.push(...checkComplexityRules(normalized, content))
  }

  if (violations.length > 0) {
    console.error('Pelanggaran aturan kode ditemukan:')
    for (const violation of violations) {
      console.error(`- ${violation}`)
    }
    process.exit(1)
  }

  console.info(
    `OK: ${files.length} file lolos pemeriksaan batas 300 LOC, zero comments, server-only, backend/frontend pattern, dan complexity.`
  )
}

runChecks()
