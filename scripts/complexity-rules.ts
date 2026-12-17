import ts from 'typescript'

export const MAX_IF_NESTING_DEPTH = 4

function isFunctionBoundary(node: ts.Node): boolean {
  return (
    ts.isFunctionDeclaration(node) ||
    ts.isFunctionExpression(node) ||
    ts.isArrowFunction(node) ||
    ts.isMethodDeclaration(node) ||
    ts.isGetAccessorDeclaration(node) ||
    ts.isSetAccessorDeclaration(node) ||
    ts.isConstructorDeclaration(node)
  )
}

export function checkComplexityRules(filePath: string, content: string): string[] {
  const normalized = filePath.split('\\').join('/')
  if (!normalized.startsWith('src/')) {
    return []
  }

  const kind =
    normalized.endsWith('.tsx') || normalized.endsWith('.jsx')
      ? ts.ScriptKind.TSX
      : ts.ScriptKind.TS
  const sf = ts.createSourceFile(normalized, content, ts.ScriptTarget.Latest, true, kind)
  const violations: string[] = []

  function walk(node: ts.Node, depth: number): void {
    if (isFunctionBoundary(node)) {
      ts.forEachChild(node, (child) => walk(child, 0))
      return
    }

    if (ts.isIfStatement(node)) {
      const nextDepth = depth + 1
      if (nextDepth > MAX_IF_NESTING_DEPTH) {
        const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
        violations.push(
          `${normalized}:${line}: kedalaman percabangan if (${nextDepth}) melebihi batas maksimal ${MAX_IF_NESTING_DEPTH}`
        )
      }
      walk(node.expression, depth)
      walk(node.thenStatement, nextDepth)
      if (node.elseStatement) {
        const elseDepth = ts.isIfStatement(node.elseStatement) ? depth : nextDepth
        walk(node.elseStatement, elseDepth)
      }
      return
    }

    ts.forEachChild(node, (child) => walk(child, depth))
  }

  walk(sf, 0)
  return violations
}
