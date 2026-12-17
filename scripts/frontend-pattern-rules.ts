import ts from 'typescript'

interface FrontendAstFacts {
  hasUseClientLine: number | null
  imports: { specifier: string; line: number; named: string[] }[]
  rawFetchLines: number[]
  rawHrLines: number[]
  useFetchDeclLines: number[]
  useEffectLines: number[]
  apiClientRefLines: number[]
  exportedTypeDecls: { name: string; line: number }[]
  nonTypeRuntimeLines: number[]
}

const FEATURE_TYPE_FILE_PATTERN = /^src\/features\/[^/]+\/(?:.*\/)?(?:types\.ts|[^/]+\.types\.ts)$/
const COMPONENT_TYPE_ALLOWLIST = /^.+Props$/
const HOOK_TYPE_ALLOWLIST = /^.+(Options|Return)$/

function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

function matchesPrefix(specifier: string, prefix: string): boolean {
  return specifier === prefix || specifier.startsWith(`${prefix}/`)
}

function isAllowedFrontendTypeStmt(stmt: ts.Statement): boolean {
  if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) {
    return true
  }
  if (ts.isExportDeclaration(stmt)) {
    return stmt.isTypeOnly
  }
  return ts.isImportDeclaration(stmt) && Boolean(stmt.importClause?.isTypeOnly)
}

function collectFrontendFacts(filePath: string, content: string): FrontendAstFacts {
  const kind =
    filePath.endsWith('.tsx') || filePath.endsWith('.jsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, kind)
  const imports: FrontendAstFacts['imports'] = []
  const rawFetchLines: number[] = []
  const rawHrLines: number[] = []
  const useFetchDeclLines: number[] = []
  const useEffectLines: number[] = []
  const apiClientRefLines: number[] = []
  const exportedTypeDecls: { name: string; line: number }[] = []
  const nonTypeRuntimeLines: number[] = []
  let hasUseClientLine: number | null = null

  for (const stmt of sf.statements) {
    if (!isAllowedFrontendTypeStmt(stmt)) {
      nonTypeRuntimeLines.push(lineOf(sf, stmt))
    }
    if (
      (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) &&
      ts.getModifiers(stmt)?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)
    ) {
      exportedTypeDecls.push({ name: stmt.name.text, line: lineOf(sf, stmt) })
    }
  }

  function visit(node: ts.Node): void {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
      const bindings = node.importClause?.namedBindings
      const named =
        bindings && ts.isNamedImports(bindings)
          ? bindings.elements.map((el) => el.propertyName?.text ?? el.name.text)
          : []
      const line = lineOf(sf, node)
      imports.push({ specifier: node.moduleSpecifier.text, line, named })
      if (node.moduleSpecifier.text === '@/lib/axios' && named.includes('apiClient')) {
        apiClientRefLines.push(line)
      }
    }
    if (
      hasUseClientLine === null &&
      ts.isExpressionStatement(node) &&
      ts.isStringLiteral(node.expression) &&
      node.expression.text === 'use client'
    ) {
      hasUseClientLine = lineOf(sf, node)
    }
    if (ts.isCallExpression(node) && ts.isIdentifier(node.expression)) {
      if (node.expression.text === 'fetch') rawFetchLines.push(lineOf(sf, node))
      if (node.expression.text === 'useEffect') useEffectLines.push(lineOf(sf, node))
    }
    if (
      (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node)) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'useFetch'
    ) {
      useFetchDeclLines.push(lineOf(sf, node))
    }
    if (ts.isIdentifier(node) && node.text === 'apiClient' && !ts.isImportSpecifier(node.parent)) {
      apiClientRefLines.push(lineOf(sf, node))
    }
    if (
      (ts.isJsxSelfClosingElement(node) || ts.isJsxOpeningElement(node)) &&
      ts.isIdentifier(node.tagName) &&
      node.tagName.text === 'hr'
    ) {
      rawHrLines.push(lineOf(sf, node))
    }
    ts.forEachChild(node, visit)
  }

  visit(sf)
  return {
    hasUseClientLine,
    imports,
    rawFetchLines,
    rawHrLines,
    useFetchDeclLines,
    useEffectLines,
    apiClientRefLines,
    exportedTypeDecls,
    nonTypeRuntimeLines
  }
}

function checkFeatureTypeRules(
  normalized: string,
  facts: FrontendAstFacts,
  layer?: string
): string[] {
  const violations: string[] = []
  if (FEATURE_TYPE_FILE_PATTERN.test(normalized)) {
    if (facts.hasUseClientLine !== null) {
      violations.push(
        `${normalized}:${facts.hasUseClientLine}: file types.ts / *.types.ts dilarang memakai 'use client'`
      )
    }
    for (const line of facts.nonTypeRuntimeLines) {
      violations.push(
        `${normalized}:${line}: file types.ts / *.types.ts hanya boleh berisi import type dan export type/interface`
      )
    }
    for (const item of facts.imports) {
      if (
        item.specifier === '@/lib/axios' ||
        item.specifier === '@tanstack/react-query' ||
        matchesPrefix(item.specifier, '@base-ui')
      ) {
        violations.push(
          `${normalized}:${item.line}: file types.ts / *.types.ts dilarang mengimpor '${item.specifier}'`
        )
      }
    }
    return violations
  }

  if (layer) {
    for (const decl of facts.exportedTypeDecls) {
      const allowed =
        (layer === 'components' && COMPONENT_TYPE_ALLOWLIST.test(decl.name)) ||
        (layer === 'hooks' && HOOK_TYPE_ALLOWLIST.test(decl.name))
      if (!allowed) {
        violations.push(
          `${normalized}:${decl.line}: deklarasi tipe '${decl.name}' wajib dipindahkan ke types.ts / *.types.ts fitur atau src/shared/`
        )
      }
    }
  }
  return violations
}

function checkFeatureLayer(normalized: string, facts: FrontendAstFacts): string[] {
  const violations: string[] = []
  const match = normalized.match(/^src\/features\/([^/]+)\/(?:(api|hooks|components)\/)?/)
  const curFeature = match?.[1]
  const layer = match?.[2]

  for (const item of facts.imports) {
    const cross = item.specifier.match(/^@\/features\/([^/]+)\/(api|hooks|components)\//)
    if (cross && cross[1] !== curFeature) {
      violations.push(
        `${normalized}:${item.line}: dilarang mengimpor internal fitur lain '${item.specifier}'`
      )
    }
    if (
      layer === 'api' &&
      (matchesPrefix(item.specifier, 'react') ||
        item.specifier === '@tanstack/react-query' ||
        matchesPrefix(item.specifier, '@base-ui') ||
        item.specifier.includes('/components/') ||
        item.specifier.includes('/hooks/'))
    ) {
      violations.push(
        `${normalized}:${item.line}: layer api/ dilarang mengimpor '${item.specifier}'`
      )
    }
    if (
      layer === 'hooks' &&
      (matchesPrefix(item.specifier, '@base-ui') || item.specifier.includes('/components/'))
    ) {
      violations.push(
        `${normalized}:${item.line}: layer hooks/ dilarang mengimpor '${item.specifier}'`
      )
    }
    if (
      layer === 'components' &&
      (item.specifier === '@/lib/axios' ||
        item.specifier.startsWith('../api/') ||
        item.specifier.includes('/api/'))
    ) {
      violations.push(
        `${normalized}:${item.line}: komponen dilarang memanggil API langsung ('${item.specifier}'), gunakan hooks`
      )
    }
  }

  if (layer === 'api' && facts.hasUseClientLine !== null) {
    violations.push(
      `${normalized}:${facts.hasUseClientLine}: layer api/ dilarang memakai 'use client'`
    )
  }
  if (layer === 'hooks' && facts.useEffectLines.length > 0 && facts.apiClientRefLines.length > 0) {
    violations.push(
      `${normalized}:${facts.useEffectLines[0]}: dilarang menggabungkan useEffect dengan apiClient, gunakan TanStack Query`
    )
  }
  if (layer === 'components' && facts.apiClientRefLines.length > 0) {
    violations.push(
      `${normalized}:${facts.apiClientRefLines[0]}: komponen dilarang memakai apiClient langsung`
    )
  }

  return [...violations, ...checkFeatureTypeRules(normalized, facts, layer)]
}

export function checkFrontendPatternRules(filePath: string, content: string): string[] {
  const normalized = filePath.split('\\').join('/')
  if (!normalized.startsWith('src/')) {
    return []
  }

  const violations: string[] = []
  const facts = collectFrontendFacts(normalized, content)
  const isFrontendZone = normalized.startsWith('src/features/') || normalized.startsWith('src/app/')

  for (const item of facts.imports) {
    if (matchesPrefix(item.specifier, '@radix-ui')) {
      violations.push(
        `${normalized}:${item.line}: dilarang mengimpor '@radix-ui/*', gunakan '@base-ui/react'`
      )
    }
    if (isFrontendZone && item.specifier === 'axios') {
      violations.push(
        `${normalized}:${item.line}: dilarang mengimpor 'axios' langsung, gunakan '@/lib/axios'`
      )
    }
    if (
      isFrontendZone &&
      facts.hasUseClientLine !== null &&
      (matchesPrefix(item.specifier, '@/server') || item.specifier === 'server-only')
    ) {
      violations.push(
        `${normalized}:${item.line}: file 'use client' dilarang mengimpor '${item.specifier}'`
      )
    }
  }

  if (normalized.startsWith('src/features/')) {
    for (const line of facts.rawFetchLines) {
      violations.push(
        `${normalized}:${line}: dilarang memanggil fetch() langsung di src/features/, gunakan apiClient`
      )
    }
    violations.push(...checkFeatureLayer(normalized, facts))
  }

  for (const line of facts.rawHrLines) {
    violations.push(
      `${normalized}:${line}: dilarang memakai <hr>; gunakan whitespace, kontras permukaan, tipografi, borderless card, atau zebra striping`
    )
  }

  if (
    /^src\/app\/(?:.+\/)?(?:page|layout)\.tsx$/.test(normalized) &&
    facts.hasUseClientLine !== null
  ) {
    violations.push(
      `${normalized}:${facts.hasUseClientLine}: page.tsx dan layout.tsx wajib Server Component (tanpa 'use client')`
    )
  }

  if (normalized.startsWith('src/features/') || normalized.startsWith('src/lib/')) {
    for (const line of facts.useFetchDeclLines) {
      violations.push(
        `${normalized}:${line}: dilarang membuat custom useFetch, gunakan TanStack Query`
      )
    }
  }

  return violations
}
