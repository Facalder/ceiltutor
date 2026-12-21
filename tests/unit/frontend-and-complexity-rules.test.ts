import { describe, expect, it } from 'vitest'
import { checkComplexityRules } from '../../scripts/complexity-rules'
import { checkFrontendPatternRules } from '../../scripts/frontend-pattern-rules'

describe('frontend pattern static rules', () => {
  it('accepts properly layered RSC pages, feature api/hooks/components, and Base UI usage', () => {
    const rscPage = [
      "import { ChatPanel } from '@/features/chat/components/chat-panel'",
      'export default function ChatPage() { return <ChatPanel /> }'
    ].join('\n')
    const apiFile = [
      "import { apiClient } from '@/lib/axios'",
      'export async function fetchHistory() { return await apiClient.get("/chat") }'
    ].join('\n')
    const hookFile = [
      "import { useQuery } from '@tanstack/react-query'",
      "import { fetchHistory } from '../api/chat'",
      'export function useChatHistory() { return useQuery({ queryKey: ["chat"], queryFn: fetchHistory }) }'
    ].join('\n')
    const componentFile = [
      "'use client'",
      "import { Dialog } from '@base-ui/react/dialog'",
      "import { useChatHistory } from '../hooks/use-chat'",
      'export interface ChatPanelProps { title: string }',
      'export function ChatPanel(props: ChatPanelProps) { const q = useChatHistory(); return <Dialog.Root open={Boolean(q.data || props.title)} /> }'
    ].join('\n')
    const hookWithAllowedTypes = [
      "import { useQuery } from '@tanstack/react-query'",
      "import { fetchHistory } from '../api/chat'",
      'export interface UseChatOptions { enabled: boolean }',
      'export type UseChatReturn = { ready: boolean }',
      'export function useChatHistory(opts: UseChatOptions): UseChatReturn { const q = useQuery({ queryKey: ["chat"], queryFn: fetchHistory, enabled: opts.enabled }); return { ready: Boolean(q.data) } }'
    ].join('\n')
    const validFeatureTypes = [
      "import type { ChatTurnResponseDto } from '@/shared/chat'",
      'export interface ChatDraftState { message: string }',
      'export type ChatMessageItem = ChatTurnResponseDto'
    ].join('\n')

    expect(checkFrontendPatternRules('src/app/chat/page.tsx', rscPage)).toEqual([])
    expect(checkFrontendPatternRules('src/features/chat/api/chat.ts', apiFile)).toEqual([])
    expect(checkFrontendPatternRules('src/features/chat/hooks/use-chat.ts', hookFile)).toEqual([])
    expect(
      checkFrontendPatternRules('src/features/chat/components/chat-panel.tsx', componentFile)
    ).toEqual([])
    expect(
      checkFrontendPatternRules('src/features/chat/hooks/use-chat-opts.ts', hookWithAllowedTypes)
    ).toEqual([])
    expect(checkFrontendPatternRules('src/features/chat/types.ts', validFeatureTypes)).toEqual([])
  })

  it('rejects @radix-ui, direct axios, raw fetch, client page/layout, useFetch, and layer leaks', () => {
    const radix = "import * as Dialog from '@radix-ui/react-dialog'\nexport const d = Dialog"
    const directAxios = "import axios from 'axios'\nexport const get = () => axios.get('/a')"
    const rawFetch = 'export async function get() { return await fetch("/api/v1/chat") }'
    const rawHr = 'export function Divider() { return <hr /> }'
    const clientPage = "'use client'\nexport default function Page() { return <div /> }"
    const clientLayout = "'use client'\nexport default function Layout() { return <div /> }"
    const clientServerLeak =
      "'use client'\nimport { getEnv } from '@/server/env'\nexport const x = getEnv"
    const customUseFetch = 'export function useFetch(url: string) { return url }'

    const badApi = [
      "'use client'",
      "import { useQuery } from '@tanstack/react-query'",
      "import { Button } from '@base-ui/react/button'",
      "import { Box } from '../components/box'",
      'export const bad = { useQuery, Button, Box }'
    ].join('\n')

    const badHook = [
      "import { useEffect } from 'react'",
      "import { Button } from '@base-ui/react/button'",
      "import { apiClient } from '@/lib/axios'",
      'export function useBad() {',
      '  useEffect(() => { void apiClient.get("/x") }, [])',
      '  return Button',
      '}'
    ].join('\n')

    const badComponent = [
      "'use client'",
      "import { apiClient } from '@/lib/axios'",
      "import { send } from '../api/chat'",
      "import { useAuth } from '@/features/auth/hooks/use-auth'",
      'export function Bad() { return { apiClient, send, useAuth } }'
    ].join('\n')

    expect(
      checkFrontendPatternRules('src/features/chat/components/dialog.tsx', radix)
    ).toHaveLength(1)
    expect(checkFrontendPatternRules('src/features/chat/api/chat.ts', directAxios)).toHaveLength(1)
    expect(checkFrontendPatternRules('src/features/chat/api/chat.ts', rawFetch)).toHaveLength(1)
    expect(checkFrontendPatternRules('src/components/ui/sample.tsx', rawHr)).toHaveLength(1)
    expect(checkFrontendPatternRules('src/app/chat/page.tsx', clientPage)).toHaveLength(1)
    expect(checkFrontendPatternRules('src/app/chat/layout.tsx', clientLayout)).toHaveLength(1)
    expect(
      checkFrontendPatternRules('src/features/chat/components/leak.tsx', clientServerLeak)
    ).toHaveLength(1)
    expect(
      checkFrontendPatternRules('src/features/chat/hooks/use-fetch.ts', customUseFetch)
    ).toHaveLength(1)
    expect(checkFrontendPatternRules('src/lib/use-fetch.ts', customUseFetch)).toHaveLength(1)
    expect(checkFrontendPatternRules('src/features/chat/api/chat.ts', badApi)).toHaveLength(4)
    expect(checkFrontendPatternRules('src/features/chat/hooks/use-bad.ts', badHook)).toHaveLength(2)
    expect(
      checkFrontendPatternRules('src/features/chat/components/bad.tsx', badComponent)
    ).toHaveLength(4)

    const badFeatureDomainTypes = [
      'export interface ChatRow { id: string }',
      'export type ChatFilter = { sessionId: string }'
    ].join('\n')
    const badFeatureTypesFile = [
      "'use client'",
      "import { apiClient } from '@/lib/axios'",
      "import { Dialog } from '@base-ui/react/dialog'",
      'export const bad = { apiClient, Dialog }',
      'export interface ValidShape { id: string }'
    ].join('\n')

    expect(
      checkFrontendPatternRules('src/features/chat/api/chat.ts', badFeatureDomainTypes)
    ).toHaveLength(2)
    expect(
      checkFrontendPatternRules('src/features/chat/hooks/use-chat.ts', badFeatureDomainTypes)
    ).toHaveLength(2)
    expect(
      checkFrontendPatternRules('src/features/chat/components/panel.tsx', badFeatureDomainTypes)
    ).toHaveLength(2)
    expect(
      checkFrontendPatternRules('src/features/chat/types.ts', badFeatureTypesFile)
    ).toHaveLength(7)
  })
})

describe('complexity static rules (max if depth <= 4)', () => {
  it('allows depth <= 4, flat else-if chains, and separate nested function scopes', () => {
    const valid = [
      'export function ok(a: number) {',
      '  if (a > 0) {',
      '    if (a > 1) {',
      '      if (a > 2) {',
      '        if (a > 3) {',
      '          const inner = () => {',
      '            if (a === 4) { return 4 }',
      '            return 0',
      '          }',
      '          return inner()',
      '        }',
      '      }',
      '    }',
      '  }',
      '  if (a === 1) return 1',
      '  else if (a === 2) return 2',
      '  else if (a === 3) return 3',
      '  else if (a === 4) return 4',
      '  else if (a === 5) return 5',
      '  else return 6',
      '}'
    ].join('\n')

    expect(checkComplexityRules('src/server/policy/sample.ts', valid)).toEqual([])
  })

  it('rejects nested if depth > 4 in both then and else blocks', () => {
    const tooDeep = [
      'export function deep(x: number) {',
      '  if (x > 0) {',
      '    if (x > 1) {',
      '      if (x > 2) {',
      '        if (x > 3) {',
      '          if (x > 4) { return true }',
      '        }',
      '      }',
      '    }',
      '  }',
      '  return false',
      '}'
    ].join('\n')

    const tooDeepInElse = [
      'export function deepElse(x: number) {',
      '  if (x < 0) { return -1 } else {',
      '    if (x > 1) {',
      '      if (x > 2) {',
      '        if (x > 3) {',
      '          if (x > 4) { return 5 }',
      '        }',
      '      }',
      '    }',
      '  }',
      '  return 0',
      '}'
    ].join('\n')

    expect(checkComplexityRules('src/server/policy/deep.ts', tooDeep)).toHaveLength(1)
    expect(checkComplexityRules('src/server/policy/deep-else.ts', tooDeepInElse)).toHaveLength(1)
  })
})

describe('frontend accessibility & form attribute static rules', () => {
  it('accepts accessible controls, SelectGroup, ellipsis placeholders, and aria-hidden icons', () => {
    const valid = [
      "import { CheckIcon } from '@phosphor-icons/react'",
      'export function GoodForm() {',
      '  return (',
      '    <Field>',
      '      <FieldLabel htmlFor="lab-nim">NIM</FieldLabel>',
      '      <Input id="lab-nim" name="nim" autoComplete="off" placeholder="Contoh: 2201020045…" />',
      '      <Select name="group">',
      '        <SelectTrigger id="lab-group"><SelectValue /></SelectTrigger>',
      '        <SelectContent>',
      '          <SelectGroup><SelectItem value="a">Pilihan A</SelectItem></SelectGroup>',
      '        </SelectContent>',
      '      </Select>',
      '      <CheckIcon aria-hidden="true" />',
      '    </Field>',
      '  )',
      '}'
    ].join('\n')

    expect(
      checkFrontendPatternRules('src/features/moderator-ops/components/good-form.tsx', valid)
    ).toEqual([])
  })

  it('rejects transition-all, missing name/autoComplete/placeholder, ASCII dots, SelectGroup omission, redundant aria-label, and naked icons', () => {
    const invalid = [
      "import { CheckIcon, WarningIcon } from '@phosphor-icons/react'",
      'export function BadForm() {',
      '  return (',
      '    <Field className="transition-all">',
      '      <FieldLabel htmlFor="bad-select">Kondisi</FieldLabel>',
      '      <Input id="bad-input" placeholder="Isi nilai..." />',
      '      <Select>',
      '        <SelectTrigger id="bad-select" aria-label="Pilih kondisi"><SelectValue /></SelectTrigger>',
      '        <SelectContent><SelectItem value="x">Opsi X</SelectItem></SelectContent>',
      '      </Select>',
      '      <span>Memuat...</span>',
      '      <CheckIcon />',
      '      <span aria-hidden="true"><WarningIcon /></span>',
      '    </Field>',
      '  )',
      '}'
    ].join('\n')

    const violations = checkFrontendPatternRules(
      'src/features/admin-dashboard/components/bad-form.tsx',
      invalid
    )
    expect(violations.some((v) => v.includes('transition-all'))).toBe(true)
    expect(violations.some((v) => v.includes('atribut name'))).toBe(true)
    expect(violations.some((v) => v.includes('autoComplete'))).toBe(true)
    expect(violations.some((v) => v.includes("karakter elipsis '…'"))).toBe(true)
    expect(violations.some((v) => v.includes('diakhiri karakter elipsis'))).toBe(true)
    expect(violations.some((v) => v.includes('SelectGroup'))).toBe(true)
    expect(violations.some((v) => v.includes('hapus aria-label redundan'))).toBe(true)
    expect(violations.some((v) => v.includes('<CheckIcon>'))).toBe(true)
    expect(violations.some((v) => v.includes('<WarningIcon>'))).toBe(false)
  })
})
