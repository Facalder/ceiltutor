import ts from 'typescript'

export interface ImportReference {
  specifier: string
  line: number
  isTypeOnly: boolean
}

export interface FileAstFacts {
  imports: ImportReference[]
  hasUseServerLine: number | null
  processEnvLine: number | null
}

const PROCESS_ENV_ALLOWED_FILES = new Set([
  'src/server/env.ts',
  'src/shared/env.ts',
  'src/instrumentation.ts'
])

const NON_SERVER_MODULE_PREFIXES = ['src/features/', 'src/lib/', 'src/shared/']

function getLineNumber(sourceFile: ts.SourceFile, pos: number): number {
  return sourceFile.getLineAndCharacterOfPosition(pos).line + 1
}

function collectAstFacts(filePath: string, content: string): FileAstFacts {
  const kind =
    filePath.endsWith('.tsx') || filePath.endsWith('.jsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sourceFile = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, kind)
  const imports: ImportReference[] = []
  let hasUseServerLine: number | null = null
  let processEnvLine: number | null = null

  function visit(node: ts.Node): void {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      imports.push({
        specifier: node.moduleSpecifier.text,
        line: getLineNumber(sourceFile, node.getStart(sourceFile)),
        isTypeOnly: Boolean(node.importClause?.isTypeOnly)
      })
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      imports.push({
        specifier: node.moduleSpecifier.text,
        line: getLineNumber(sourceFile, node.getStart(sourceFile)),
        isTypeOnly: node.isTypeOnly
      })
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      imports.push({
        specifier: node.arguments[0].text,
        line: getLineNumber(sourceFile, node.getStart(sourceFile)),
        isTypeOnly: false
      })
    }

    if (
      hasUseServerLine === null &&
      ts.isExpressionStatement(node) &&
      ts.isStringLiteral(node.expression) &&
      node.expression.text === 'use server'
    ) {
      hasUseServerLine = getLineNumber(sourceFile, node.getStart(sourceFile))
    }

    if (
      processEnvLine === null &&
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'process' &&
      node.name.text === 'env'
    ) {
      processEnvLine = getLineNumber(sourceFile, node.getStart(sourceFile))
    }

    ts.forEachChild(node, visit)
  }

  visit(sourceFile)
  return { imports, hasUseServerLine, processEnvLine }
}

function matchesPrefix(specifier: string, prefix: string): boolean {
  return specifier === prefix || specifier.startsWith(`${prefix}/`)
}

function isRepositoryImport(specifier: string): boolean {
  return (
    specifier.endsWith('.repository') ||
    specifier.endsWith('.repository.ts') ||
    specifier.includes('.repository/')
  )
}

function isServiceImport(specifier: string): boolean {
  return (
    specifier.endsWith('.service') ||
    specifier.endsWith('.service.ts') ||
    specifier.includes('.service/')
  )
}

function isControllerImport(specifier: string): boolean {
  return (
    specifier.endsWith('.controller') ||
    specifier.endsWith('.controller.ts') ||
    specifier.includes('.controller/')
  )
}

function isUnisolatedAiSdkImport(specifier: string): boolean {
  return (
    specifier === 'ai' ||
    specifier.startsWith('ai/') ||
    matchesPrefix(specifier, '@ai-sdk') ||
    matchesPrefix(specifier, '@google/genai')
  )
}

function checkControllerImports(filePath: string, imports: ImportReference[]): string[] {
  const violations: string[] = []
  for (const item of imports) {
    const forbidden =
      matchesPrefix(item.specifier, 'drizzle-orm') ||
      matchesPrefix(item.specifier, '@/server/db') ||
      matchesPrefix(item.specifier, '@neondatabase/serverless') ||
      isUnisolatedAiSdkImport(item.specifier) ||
      matchesPrefix(item.specifier, '@/server/llm') ||
      matchesPrefix(item.specifier, '@/server/policy') ||
      isRepositoryImport(item.specifier)
    if (forbidden) {
      violations.push(
        `${filePath}:${item.line}: controller dilarang mengimpor '${item.specifier}' (gunakan service layer)`
      )
    }
  }
  return violations
}

function checkServiceImports(filePath: string, imports: ImportReference[]): string[] {
  const violations: string[] = []
  for (const item of imports) {
    const forbidden =
      matchesPrefix(item.specifier, 'hono') ||
      matchesPrefix(item.specifier, '@hono') ||
      matchesPrefix(item.specifier, '@/server/api/response') ||
      matchesPrefix(item.specifier, '@/server/api/app') ||
      matchesPrefix(item.specifier, '@/server/api/middleware') ||
      isControllerImport(item.specifier)
    if (forbidden) {
      violations.push(
        `${filePath}:${item.line}: service dilarang mengimpor '${item.specifier}' (service harus framework-agnostic)`
      )
    }
  }
  return violations
}

function checkRepositoryImports(filePath: string, imports: ImportReference[]): string[] {
  const violations: string[] = []
  for (const item of imports) {
    const forbidden =
      matchesPrefix(item.specifier, 'hono') ||
      matchesPrefix(item.specifier, '@hono') ||
      matchesPrefix(item.specifier, '@/server/api') ||
      matchesPrefix(item.specifier, '@/server/llm') ||
      isUnisolatedAiSdkImport(item.specifier) ||
      matchesPrefix(item.specifier, '@/server/policy') ||
      isServiceImport(item.specifier) ||
      isControllerImport(item.specifier)
    if (forbidden) {
      violations.push(
        `${filePath}:${item.line}: repository dilarang mengimpor '${item.specifier}' (repository hanya akses DB)`
      )
    }
  }
  return violations
}

export function checkBackendPatternRules(filePath: string, content: string): string[] {
  const normalized = filePath.split('\\').join('/')
  if (!normalized.startsWith('src/')) {
    return []
  }

  const violations: string[] = []
  const facts = collectAstFacts(normalized, content)

  if (facts.hasUseServerLine !== null) {
    violations.push(
      `${normalized}:${facts.hasUseServerLine}: dilarang menggunakan 'use server' (semua mutasi wajib lewat Hono API)`
    )
  }

  if (facts.processEnvLine !== null && !PROCESS_ENV_ALLOWED_FILES.has(normalized)) {
    violations.push(
      `${normalized}:${facts.processEnvLine}: dilarang mengakses process.env langsung (gunakan getEnv() atau getPublicEnv())`
    )
  }

  if (NON_SERVER_MODULE_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    for (const item of facts.imports) {
      if (matchesPrefix(item.specifier, '@/server') || item.specifier === 'server-only') {
        violations.push(
          `${normalized}:${item.line}: modul client/shared dilarang mengimpor '${item.specifier}'`
        )
      }
    }
  }

  if (normalized.startsWith('src/server/')) {
    for (const item of facts.imports) {
      if (
        !item.isTypeOnly &&
        (item.specifier === '@neondatabase/serverless' ||
          item.specifier === 'drizzle-orm/neon-serverless') &&
        normalized !== 'src/server/db/index.ts'
      ) {
        violations.push(
          `${normalized}:${item.line}: koneksi Pool/Drizzle hanya boleh dibuat di src/server/db/index.ts`
        )
      }

      if (
        !item.isTypeOnly &&
        isUnisolatedAiSdkImport(item.specifier) &&
        !normalized.startsWith('src/server/llm/')
      ) {
        violations.push(
          `${normalized}:${item.line}: SDK AI runtime (${item.specifier}) hanya boleh diimpor dari src/server/llm/`
        )
      }
    }
  }

  if (normalized.startsWith('src/server/api/')) {
    for (const item of facts.imports) {
      if (
        matchesPrefix(item.specifier, 'drizzle-orm') ||
        matchesPrefix(item.specifier, '@/server/db')
      ) {
        violations.push(
          `${normalized}:${item.line}: layer api/ dilarang mengimpor '${item.specifier}'`
        )
      }
    }
  }

  if (normalized.startsWith('src/server/modules/')) {
    if (normalized.endsWith('.controller.ts')) {
      violations.push(...checkControllerImports(normalized, facts.imports))
    } else if (normalized.endsWith('.service.ts')) {
      violations.push(...checkServiceImports(normalized, facts.imports))
    } else if (normalized.endsWith('.repository.ts')) {
      violations.push(...checkRepositoryImports(normalized, facts.imports))
    }
  }

  return violations
}
