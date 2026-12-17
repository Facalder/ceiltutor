import {
  type BackendAstFacts,
  collectBackendAstFacts,
  matchesAnyPrefix,
  matchesPrefix
} from './backend-ast-facts'

const PROCESS_ENV_ALLOWED_FILES = new Set([
  'src/server/env.ts',
  'src/shared/env.ts',
  'src/instrumentation.ts'
])
const NON_SERVER_MODULE_PREFIXES = ['src/features/', 'src/lib/', 'src/shared/']
const CONTROLLER_FORBIDDEN_PREFIXES = [
  'drizzle-orm',
  '@/server/db',
  '@neondatabase/serverless',
  '@/server/llm',
  '@/server/policy'
]
const SERVICE_FORBIDDEN_PREFIXES = [
  'hono',
  '@hono',
  '@/server/api/response',
  '@/server/api/app',
  '@/server/api/middleware'
]
const REPOSITORY_FORBIDDEN_PREFIXES = [
  'hono',
  '@hono',
  '@/server/api',
  '@/server/llm',
  '@/server/policy'
]
const ALLOWED_COLOCATED_MODULE_TYPES = /^(Create[A-Z].*ControllerOptions|[A-Z].*Deps)$/

function isLayerImport(specifier: string, layer: 'repository' | 'service' | 'controller'): boolean {
  const suffix = `.${layer}`
  return (
    specifier.endsWith(suffix) ||
    specifier.endsWith(`${suffix}.ts`) ||
    specifier.includes(`${suffix}/`)
  )
}

function isUnisolatedAiSdkImport(specifier: string): boolean {
  return (
    matchesPrefix(specifier, 'ai') ||
    matchesPrefix(specifier, '@ai-sdk') ||
    matchesPrefix(specifier, '@google/genai')
  )
}

function checkControllerRules(normalized: string, facts: BackendAstFacts): string[] {
  const violations: string[] = []
  for (const item of facts.imports) {
    const forbidden =
      matchesAnyPrefix(item.specifier, CONTROLLER_FORBIDDEN_PREFIXES) ||
      isUnisolatedAiSdkImport(item.specifier) ||
      isLayerImport(item.specifier, 'repository')
    if (forbidden) {
      violations.push(
        `${normalized}:${item.line}: controller dilarang mengimpor '${item.specifier}' (gunakan service layer)`
      )
    }
  }
  for (const line of facts.rawReqJsonLines) {
    violations.push(
      `${normalized}:${line}: controller wajib memakai zValidator, dilarang c.req.json()`
    )
  }
  for (const line of facts.localExtractActorLines) {
    violations.push(
      `${normalized}:${line}: dilarang membuat extractActor lokal, gunakan extractRequestActor`
    )
  }
  for (const line of facts.requirePermissionMiddlewareLines) {
    violations.push(
      `${normalized}:${line}: dilarang menyuntikkan requirePermissionMiddleware, gunakan requirePermission langsung`
    )
  }
  return violations
}

function checkModuleLayerRules(normalized: string, facts: BackendAstFacts): string[] {
  if (normalized.endsWith('.controller.ts')) {
    return checkControllerRules(normalized, facts)
  }

  const violations: string[] = []
  if (normalized.endsWith('.service.ts')) {
    for (const item of facts.imports) {
      if (
        matchesAnyPrefix(item.specifier, SERVICE_FORBIDDEN_PREFIXES) ||
        isLayerImport(item.specifier, 'controller')
      ) {
        violations.push(
          `${normalized}:${item.line}: service dilarang mengimpor '${item.specifier}' (service harus framework-agnostic)`
        )
      }
    }
  } else if (normalized.endsWith('.repository.ts')) {
    for (const item of facts.imports) {
      const forbidden =
        matchesAnyPrefix(item.specifier, REPOSITORY_FORBIDDEN_PREFIXES) ||
        isUnisolatedAiSdkImport(item.specifier) ||
        isLayerImport(item.specifier, 'service') ||
        isLayerImport(item.specifier, 'controller')
      if (forbidden) {
        violations.push(
          `${normalized}:${item.line}: repository dilarang mengimpor '${item.specifier}' (repository hanya akses DB)`
        )
      }
    }
  }
  return violations
}

function checkModuleRules(normalized: string, facts: BackendAstFacts): string[] {
  const violations: string[] = []
  const currentModule = normalized.match(/^src\/server\/modules\/([^/]+)\//)?.[1]

  for (const item of facts.imports) {
    const crossRepo = item.specifier.match(/^@\/server\/modules\/([^/]+)\/[^/]+\.repository/)
    if (crossRepo && crossRepo[1] !== currentModule) {
      violations.push(
        `${normalized}:${item.line}: dilarang mengimpor repository lintas modul '${item.specifier}'`
      )
    }
    const isDirectAudit =
      item.specifier === '@/server/db/schema/audit-logs' ||
      (item.specifier === '@/server/db/schema' && item.namedBindings.includes('auditLogs'))
    const isAllowedAuditLogTarget =
      normalized === 'src/server/modules/audit-logs/audit-logs.repository.ts' ||
      (item.isTypeOnly && normalized === 'src/server/modules/audit-logs/audit-logs.types.ts')
    if (isDirectAudit && !isAllowedAuditLogTarget) {
      violations.push(
        `${normalized}:${item.line}: dilarang mengakses tabel auditLogs langsung (gunakan insertAuditLog)`
      )
    }
  }

  for (const item of facts.forbiddenInterfaceLines) {
    violations.push(
      `${normalized}:${item.line}: dilarang membuat interface abstrak '${item.name}' (gunakan plain object/DI sederhana)`
    )
  }

  if (normalized.endsWith('.types.ts')) {
    for (const line of facts.nonTypeRuntimeLines) {
      violations.push(
        `${normalized}:${line}: file *.types.ts hanya boleh berisi deklarasi tipe (import type, export type/interface)`
      )
    }
    for (const item of facts.imports) {
      if (matchesPrefix(item.specifier, 'hono') || matchesPrefix(item.specifier, '@hono')) {
        violations.push(
          `${normalized}:${item.line}: file *.types.ts dilarang mengimpor '${item.specifier}'`
        )
      }
    }
  } else {
    for (const decl of facts.exportedTypeDecls) {
      if (!ALLOWED_COLOCATED_MODULE_TYPES.test(decl.name)) {
        violations.push(
          `${normalized}:${decl.line}: deklarasi tipe '${decl.name}' wajib dipindahkan ke file <feature>.types.ts`
        )
      }
    }
  }

  return [...violations, ...checkModuleLayerRules(normalized, facts)]
}

export function checkBackendPatternRules(filePath: string, content: string): string[] {
  const normalized = filePath.split('\\').join('/')
  if (!normalized.startsWith('src/')) {
    return []
  }

  const violations: string[] = []
  const facts = collectBackendAstFacts(normalized, content)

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

  for (const item of facts.imports) {
    if (matchesPrefix(item.specifier, 'hono/client')) {
      violations.push(
        `${normalized}:${item.line}: dilarang mengimpor 'hono/client' (gunakan apiClient tunggal)`
      )
    }
    const nonServer = NON_SERVER_MODULE_PREFIXES.some((prefix) => normalized.startsWith(prefix))
    if (
      nonServer &&
      (matchesPrefix(item.specifier, '@/server') || item.specifier === 'server-only')
    ) {
      violations.push(
        `${normalized}:${item.line}: modul client/shared dilarang mengimpor '${item.specifier}'`
      )
    }
    if (normalized.startsWith('src/server/') && !item.isTypeOnly) {
      const isNeonPool =
        item.specifier === '@neondatabase/serverless' ||
        item.specifier === 'drizzle-orm/neon-serverless'
      if (isNeonPool && normalized !== 'src/server/db/index.ts') {
        violations.push(
          `${normalized}:${item.line}: koneksi Pool/Drizzle hanya boleh dibuat di src/server/db/index.ts`
        )
      }
      if (isUnisolatedAiSdkImport(item.specifier) && !normalized.startsWith('src/server/llm/')) {
        violations.push(
          `${normalized}:${item.line}: SDK AI runtime (${item.specifier}) hanya boleh diimpor dari src/server/llm/`
        )
      }
    }
    if (
      normalized.startsWith('src/server/api/') &&
      (matchesPrefix(item.specifier, 'drizzle-orm') || matchesPrefix(item.specifier, '@/server/db'))
    ) {
      violations.push(
        `${normalized}:${item.line}: layer api/ dilarang mengimpor '${item.specifier}'`
      )
    }
  }

  if (normalized.startsWith('src/server/modules/')) {
    violations.push(...checkModuleRules(normalized, facts))
  }

  return violations
}
