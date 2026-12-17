import ts from 'typescript'

export interface ImportReference {
  specifier: string
  line: number
  isTypeOnly: boolean
  namedBindings: string[]
}

export interface ExportedTypeDecl {
  name: string
  line: number
}

export interface BackendAstFacts {
  imports: ImportReference[]
  hasUseServerLine: number | null
  processEnvLine: number | null
  rawReqJsonLines: number[]
  localExtractActorLines: number[]
  requirePermissionMiddlewareLines: number[]
  forbiddenInterfaceLines: ExportedTypeDecl[]
  exportedTypeDecls: ExportedTypeDecl[]
  nonTypeRuntimeLines: number[]
}

const LAYER_FORBIDDEN_INTERFACE_PATTERN = /^I[A-Z].*(Repository|Service)$/

export function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

export function matchesPrefix(specifier: string, prefix: string): boolean {
  return specifier === prefix || specifier.startsWith(`${prefix}/`)
}

export function matchesAnyPrefix(specifier: string, prefixes: readonly string[]): boolean {
  return prefixes.some((prefix) => matchesPrefix(specifier, prefix))
}

function collectNamedBindings(node: ts.ImportDeclaration): string[] {
  const bindings = node.importClause?.namedBindings
  if (!bindings || !ts.isNamedImports(bindings)) {
    return []
  }
  return bindings.elements.map((el) => el.propertyName?.text ?? el.name.text)
}

function isRawReqJsonCall(node: ts.CallExpression): boolean {
  const expr = node.expression
  return (
    ts.isPropertyAccessExpression(expr) &&
    expr.name.text === 'json' &&
    ts.isPropertyAccessExpression(expr.expression) &&
    expr.expression.name.text === 'req'
  )
}

function isAllowedTypeFileStatement(stmt: ts.Statement): boolean {
  if (ts.isInterfaceDeclaration(stmt) || ts.isTypeAliasDeclaration(stmt)) {
    return true
  }
  if (ts.isExportDeclaration(stmt)) {
    return stmt.isTypeOnly
  }
  if (ts.isImportDeclaration(stmt)) {
    const isServerOnly =
      stmt.importClause === undefined &&
      ts.isStringLiteral(stmt.moduleSpecifier) &&
      stmt.moduleSpecifier.text === 'server-only'
    return isServerOnly || Boolean(stmt.importClause?.isTypeOnly)
  }
  return false
}

export function collectBackendAstFacts(filePath: string, content: string): BackendAstFacts {
  const kind =
    filePath.endsWith('.tsx') || filePath.endsWith('.jsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  const sf = ts.createSourceFile(filePath, content, ts.ScriptTarget.Latest, true, kind)
  const imports: ImportReference[] = []
  const rawReqJsonLines: number[] = []
  const localExtractActorLines: number[] = []
  const requirePermissionMiddlewareLines: number[] = []
  const forbiddenInterfaceLines: ExportedTypeDecl[] = []
  const exportedTypeDecls: ExportedTypeDecl[] = []
  const nonTypeRuntimeLines: number[] = []
  let hasUseServerLine: number | null = null
  let processEnvLine: number | null = null

  for (const stmt of sf.statements) {
    if (!isAllowedTypeFileStatement(stmt)) {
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
      imports.push({
        specifier: node.moduleSpecifier.text,
        line: lineOf(sf, node),
        isTypeOnly: Boolean(node.importClause?.isTypeOnly),
        namedBindings: collectNamedBindings(node)
      })
    } else if (
      ts.isExportDeclaration(node) &&
      node.moduleSpecifier &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      imports.push({
        specifier: node.moduleSpecifier.text,
        line: lineOf(sf, node),
        isTypeOnly: node.isTypeOnly,
        namedBindings: []
      })
    } else if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments.length === 1 &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      imports.push({
        specifier: node.arguments[0].text,
        line: lineOf(sf, node),
        isTypeOnly: false,
        namedBindings: []
      })
    }

    if (
      hasUseServerLine === null &&
      ts.isExpressionStatement(node) &&
      ts.isStringLiteral(node.expression) &&
      node.expression.text === 'use server'
    ) {
      hasUseServerLine = lineOf(sf, node)
    }

    if (
      processEnvLine === null &&
      ts.isPropertyAccessExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === 'process' &&
      node.name.text === 'env'
    ) {
      processEnvLine = lineOf(sf, node)
    }

    if (ts.isCallExpression(node) && isRawReqJsonCall(node)) {
      rawReqJsonLines.push(lineOf(sf, node))
    }

    if (
      (ts.isFunctionDeclaration(node) || ts.isVariableDeclaration(node)) &&
      node.name &&
      ts.isIdentifier(node.name) &&
      node.name.text === 'extractActor'
    ) {
      localExtractActorLines.push(lineOf(sf, node))
    }

    if (ts.isIdentifier(node) && node.text === 'requirePermissionMiddleware') {
      requirePermissionMiddlewareLines.push(lineOf(sf, node))
    }

    if (ts.isInterfaceDeclaration(node) && LAYER_FORBIDDEN_INTERFACE_PATTERN.test(node.name.text)) {
      forbiddenInterfaceLines.push({ name: node.name.text, line: lineOf(sf, node) })
    }

    ts.forEachChild(node, visit)
  }

  visit(sf)
  return {
    imports,
    hasUseServerLine,
    processEnvLine,
    rawReqJsonLines,
    localExtractActorLines,
    requirePermissionMiddlewareLines,
    forbiddenInterfaceLines,
    exportedTypeDecls,
    nonTypeRuntimeLines
  }
}
