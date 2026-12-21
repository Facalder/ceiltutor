import ts from 'typescript'

const PHOSPHOR_PREFIX = '@phosphor-icons/react'
const CONTROL_TAGS_NEED_NAME = new Set([
  'Input',
  'Textarea',
  'InputGroupInput',
  'InputGroupTextarea',
  'InputOTP',
  'Select'
])
const TEXT_CONTROL_TAGS = new Set(['Input', 'Textarea', 'InputGroupInput', 'InputGroupTextarea'])
const PLACEHOLDER_ATTRS = new Set(['placeholder', 'searchPlaceholder'])
const ELLIPSIS_TEXT_ATTRS = new Set(['placeholder', 'searchPlaceholder', 'pendingLabel'])

function lineOf(sf: ts.SourceFile, node: ts.Node): number {
  return sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1
}

function getTagName(node: ts.JsxOpeningLikeElement): string {
  return node.tagName.getText(node.getSourceFile())
}

function getAttr(attrs: ts.JsxAttributes, name: string): ts.JsxAttribute | undefined {
  return attrs.properties.find(
    (prop): prop is ts.JsxAttribute => ts.isJsxAttribute(prop) && prop.name.getText() === name
  )
}

function hasSpreadAttr(attrs: ts.JsxAttributes): boolean {
  return attrs.properties.some((prop) => ts.isJsxSpreadAttribute(prop))
}

function getStaticStringAttr(attr: ts.JsxAttribute | undefined): string | null {
  if (!attr?.initializer) return null
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text
  if (
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression &&
    (ts.isStringLiteral(attr.initializer.expression) ||
      ts.isNoSubstitutionTemplateLiteral(attr.initializer.expression))
  ) {
    return attr.initializer.expression.text
  }
  return null
}

function collectPhosphorIcons(sf: ts.SourceFile): Set<string> {
  const icons = new Set<string>()
  for (const stmt of sf.statements) {
    if (!ts.isImportDeclaration(stmt) || !ts.isStringLiteral(stmt.moduleSpecifier)) continue
    const spec = stmt.moduleSpecifier.text
    if (spec !== PHOSPHOR_PREFIX && !spec.startsWith(`${PHOSPHOR_PREFIX}/`)) continue
    const named = stmt.importClause?.namedBindings
    if (named && ts.isNamedImports(named)) {
      for (const el of named.elements) icons.add(el.name.text)
    }
  }
  return icons
}

function collectFieldLabelIds(sf: ts.SourceFile): Set<string> {
  const ids = new Set<string>()
  function visit(node: ts.Node): void {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      getTagName(node) === 'FieldLabel'
    ) {
      const htmlFor = getStaticStringAttr(getAttr(node.attributes, 'htmlFor'))
      if (htmlFor) ids.add(htmlFor)
    }
    ts.forEachChild(node, visit)
  }
  visit(sf)
  return ids
}

function hasTrueAriaHidden(attr: ts.JsxAttribute | undefined): boolean {
  if (!attr) return false
  if (!attr.initializer) return true
  const strVal = getStaticStringAttr(attr)
  if (strVal !== null) return strVal === 'true'
  return (
    ts.isJsxExpression(attr.initializer) &&
    attr.initializer.expression?.kind === ts.SyntaxKind.TrueKeyword
  )
}

function checkEllipsisAndPlaceholder(
  normalized: string,
  sf: ts.SourceFile,
  attr: ts.JsxAttribute,
  violations: string[]
): void {
  const attrName = attr.name.getText(sf)
  if (!ELLIPSIS_TEXT_ATTRS.has(attrName)) return
  const text = getStaticStringAttr(attr)
  if (text === null || text.includes('\n')) return
  const line = lineOf(sf, attr)
  if (text.includes('...')) {
    violations.push(
      `${normalized}:${line}: gunakan karakter elipsis '…' daripada '...' pada ${attrName}`
    )
  }
  if (PLACEHOLDER_ATTRS.has(attrName) && text.length > 0 && !text.endsWith('…')) {
    violations.push(
      `${normalized}:${line}: placeholder '${text}' wajib diakhiri karakter elipsis '…'`
    )
  }
}

function checkRoleControlAttrs(
  normalized: string,
  sf: ts.SourceFile,
  el: ts.JsxOpeningLikeElement,
  violations: string[]
): void {
  const tag = getTagName(el)
  if (!CONTROL_TAGS_NEED_NAME.has(tag) || hasSpreadAttr(el.attributes)) return
  const typeVal = getStaticStringAttr(getAttr(el.attributes, 'type'))
  if (typeVal === 'hidden') return
  const line = lineOf(sf, el)
  if (!getAttr(el.attributes, 'name')) {
    violations.push(`${normalized}:${line}: kontrol <${tag}> wajib memiliki atribut name`)
  }
  if (!TEXT_CONTROL_TAGS.has(tag) || typeVal === 'file') return
  if (!getAttr(el.attributes, 'autoComplete')) {
    violations.push(
      `${normalized}:${line}: kontrol <${tag}> wajib memiliki atribut autoComplete eksplisit`
    )
  }
  if (!getAttr(el.attributes, 'placeholder')) {
    violations.push(`${normalized}:${line}: kontrol <${tag}> wajib memiliki atribut placeholder`)
  }
}

function checkSelectAndIcons(
  normalized: string,
  sf: ts.SourceFile,
  el: ts.JsxOpeningLikeElement,
  ancestors: ts.JsxOpeningLikeElement[],
  fieldLabelIds: Set<string>,
  phosphorIcons: Set<string>,
  isRoleOrLayout: boolean,
  violations: string[]
): void {
  const tag = getTagName(el)
  const line = lineOf(sf, el)
  if (isRoleOrLayout && tag === 'SelectItem') {
    const inContent = ancestors.some((a) => getTagName(a) === 'SelectContent')
    const inGroup = ancestors.some((a) => getTagName(a) === 'SelectGroup')
    if (inContent && !inGroup) {
      violations.push(
        `${normalized}:${line}: <SelectItem> di dalam <SelectContent> wajib dibungkus <SelectGroup>`
      )
    }
  } else if (isRoleOrLayout && tag === 'SelectTrigger') {
    const triggerId = getStaticStringAttr(getAttr(el.attributes, 'id'))
    if (triggerId && fieldLabelIds.has(triggerId) && getAttr(el.attributes, 'aria-label')) {
      violations.push(
        `${normalized}:${line}: <SelectTrigger id="${triggerId}"> sudah terhubung ke <FieldLabel>, hapus aria-label redundan`
      )
    }
  }
  if (!phosphorIcons.has(tag) || hasSpreadAttr(el.attributes)) return
  const hiddenByAncestor = ancestors.some((a) =>
    hasTrueAriaHidden(getAttr(a.attributes, 'aria-hidden'))
  )
  if (
    getAttr(el.attributes, 'aria-hidden') ||
    getAttr(el.attributes, 'aria-label') ||
    getAttr(el.attributes, 'role') ||
    hiddenByAncestor
  ) {
    return
  }
  violations.push(
    `${normalized}:${line}: ikon dekoratif <${tag}> wajib menyertakan aria-hidden="true"`
  )
}

export function checkFrontendA11yRules(normalized: string, sf: ts.SourceFile): string[] {
  if (!normalized.startsWith('src/') || !normalized.endsWith('.tsx')) return []
  const violations: string[] = []
  const phosphorIcons = collectPhosphorIcons(sf)
  const fieldLabelIds = collectFieldLabelIds(sf)
  const isRoleOrLayout =
    normalized.startsWith('src/features/') || normalized.startsWith('src/components/layout/')
  const ancestors: ts.JsxOpeningLikeElement[] = []

  function walkElement(
    el: ts.JsxOpeningLikeElement,
    children: readonly ts.JsxChild[] | null
  ): void {
    for (const prop of el.attributes.properties) {
      if (ts.isJsxAttribute(prop)) checkEllipsisAndPlaceholder(normalized, sf, prop, violations)
    }
    if (isRoleOrLayout) checkRoleControlAttrs(normalized, sf, el, violations)
    checkSelectAndIcons(
      normalized,
      sf,
      el,
      ancestors,
      fieldLabelIds,
      phosphorIcons,
      isRoleOrLayout,
      violations
    )
    ancestors.push(el)
    if (children) {
      ts.forEachChild(el.attributes, visit)
      for (const child of children) visit(child)
    } else {
      ts.forEachChild(el, visit)
    }
    ancestors.pop()
  }

  function visit(node: ts.Node): void {
    if (
      (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) &&
      /\btransition-all\b/.test(node.text)
    ) {
      violations.push(
        `${normalized}:${lineOf(sf, node)}: dilarang memakai 'transition-all', sebutkan properti transisi eksplisit`
      )
    }
    if (ts.isJsxText(node) && node.text.includes('...')) {
      violations.push(
        `${normalized}:${lineOf(sf, node)}: gunakan karakter elipsis '…' daripada '...' di teks UI`
      )
    }
    if (ts.isJsxElement(node)) {
      walkElement(node.openingElement, node.children)
      return
    }
    if (ts.isJsxSelfClosingElement(node)) {
      walkElement(node, null)
      return
    }
    ts.forEachChild(node, visit)
  }

  visit(sf)
  return violations
}
