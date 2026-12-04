import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { ConflictError, ForbiddenError, NotFoundError } from '@/server/api/errors'
import { assembleStage2SystemPrompt } from '@/server/modules/prompts/prompts.assembler'
import { createPromptsPreviewService } from '@/server/modules/prompts/prompts.preview.service'
import { createPromptsService } from '@/server/modules/prompts/prompts.service'
import type {
  PromptActorContext,
  PromptConfigRowRecord
} from '@/server/modules/prompts/prompts.types'
import { resolvePolicyDirective } from '@/server/policy'
import { createPromptConfigSchema } from '@/shared/prompts'

function makeActor(role: PromptActorContext['actorRole'] = 'admin'): PromptActorContext {
  return {
    actorId: '11111111-1111-4111-8111-111111111111',
    actorRole: role,
    requestId: 'req-prompt-1',
    ipAddress: '127.0.0.1',
    userAgent: 'vitest'
  }
}

function createFakePromptsEnv() {
  const store = new Map<string, PromptConfigRowRecord>()
  const audits: string[] = []
  let seq = 1
  const now = new Date('2026-12-04T14:55:00.000Z')

  const repository = {
    listPromptConfigsPaginated: vi.fn(async () => {
      const rows = Array.from(store.values()).filter((r) => r.deletedAt === null)
      return { rows, total: rows.length }
    }),
    findPromptConfigById: vi.fn(async (id: string) => {
      const row = store.get(id) ?? null
      return row && row.deletedAt === null ? row : null
    }),
    findPromptConfigByVersion: vi.fn(
      async (version: string) =>
        Array.from(store.values()).find((r) => r.version === version && r.deletedAt === null) ??
        null
    ),
    findActiveDefaultPromptConfig: vi.fn(
      async () => Array.from(store.values()).find((r) => r.isActive && r.deletedAt === null) ?? null
    ),
    existsActiveLlmConfig: vi.fn(async () => true),
    insertPromptConfig: vi.fn(async (input) => {
      const row: PromptConfigRowRecord = {
        ...input,
        id: `30000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
        isFrozen: false,
        frozenAt: null,
        deletedAt: null,
        createdAt: now,
        updatedAt: now
      }
      store.set(row.id, row)
      return row
    }),
    updatePromptConfig: vi.fn(async (id: string, patch) => {
      const existing = store.get(id)
      if (!existing || existing.deletedAt !== null) return null
      const updated = { ...existing, ...patch, updatedAt: now }
      store.set(id, updated)
      return updated
    }),
    freezePromptConfig: vi.fn(async (id: string, frozenAt: Date) => {
      const existing = store.get(id)
      if (!existing || existing.isFrozen || existing.deletedAt !== null) return null
      const updated = { ...existing, isFrozen: true, frozenAt, updatedAt: now }
      store.set(id, updated)
      return updated
    }),
    softDeletePromptConfig: vi.fn(async ({ recordId }) => {
      const existing = store.get(recordId)
      if (!existing || existing.deletedAt !== null) throw new NotFoundError()
      store.set(recordId, { ...existing, deletedAt: now })
      return { archiveId: '99999999-9999-4999-8999-999999999999', deletedAt: now }
    }),
    insertPromptAuditLog: vi.fn(async (input) => {
      audits.push(input.action)
    })
  }

  const service = createPromptsService({
    repository: repository as never,
    runInTransaction: async <T>(fn: (tx: never) => Promise<T>) => await fn({} as never),
    now: () => now,
    clampLimit: (limit?: number) => Math.min(limit ?? 20, 100)
  })
  const previewService = createPromptsPreviewService({ repository: repository as never })

  return { service, previewService, audits }
}

describe('prompts module service and assembler', () => {
  it('requires {{POLICY_DIRECTIVE}} placeholder in stage2TreatmentPrompt', () => {
    const missingPlaceholder = createPromptConfigSchema.safeParse({
      version: 'v0.1.0-bad',
      stage1SystemPrompt: 'Ekstrak bukti proses debugging mahasiswa ke JSON.',
      stage2TreatmentPrompt: 'Bantu mahasiswa tanpa menyisipkan directive placeholder.',
      controlSystemPrompt: 'Bantu mahasiswa debugging tanpa memberi kode solusi langsung.'
    })
    expect(missingPlaceholder.success).toBe(false)
  })

  it('manages prompt lifecycle, freeze lock, and isolated prompt assembly', async () => {
    const env = createFakePromptsEnv()
    const admin = makeActor('admin')
    const student = makeActor('student')

    await expect(env.service.listPromptConfigs(student, { page: 1 })).rejects.toThrow(
      ForbiddenError
    )

    const input = createPromptConfigSchema.parse({
      version: 'v0.1.0-draft',
      stage1SystemPrompt: 'Ekstrak bukti proses debugging mahasiswa secara objektif.',
      stage2TreatmentPrompt:
        'Anda adalah tutor debugging.\n{{POLICY_DIRECTIVE}}\n{{PROBLEM_CONTEXT}}',
      controlSystemPrompt: 'Anda adalah tutor debugging tanpa memberikan kode solusi langsung.',
      isActive: true
    })
    const created = await env.service.createPromptConfig(admin, input)
    expect(created.version).toBe('v0.1.0-draft')

    await expect(env.service.createPromptConfig(admin, input)).rejects.toThrow(ConflictError)

    const previewTreatment = await env.previewService.previewPromptAssembly(admin, created.id, {
      condition: 'treatment',
      lockedCeiling: 'HC2',
      allowDirectSolution: false,
      problemLanguage: 'go',
      problemTitle: 'Linear Search',
      problemDescription: 'Cek indeks loop',
      starterCode: 'func search(a []int, x int) int { return -1 }'
    })
    expect(previewTreatment.stage1SystemPrompt).toContain('<PROBLEM_CONTEXT>')
    expect(previewTreatment.responseSystemPrompt).toContain('<HINT_CEILING_POLICY>')
    expect(previewTreatment.responseSystemPrompt).toContain('HC2')

    const previewControl = await env.previewService.previewPromptAssembly(admin, created.id, {
      condition: 'control',
      lockedCeiling: 'HC3',
      allowDirectSolution: false,
      problemLanguage: 'java',
      problemTitle: 'Linear Search',
      problemDescription: 'Cek indeks loop',
      starterCode: 'int search(int[] a, int x) { return -1; }'
    })
    expect(previewControl.stage1SystemPrompt).toBeNull()
    expect(previewControl.responseSystemPrompt).toContain('<BASELINE_POLICY>')

    const directive = resolvePolicyDirective({
      mode: 'adaptive_ceiling',
      lockedCeiling: 'HC1',
      allowDirectSolution: false
    })
    const assembledDirect = assembleStage2SystemPrompt(
      { stage2TreatmentPrompt: 'Instruksi tanpa placeholder manual.' },
      directive,
      {
        title: 'Bug',
        language: 'go',
        description: 'Deskripsi',
        starterCode: 'package main'
      }
    )
    expect(assembledDirect).toContain('HC1')

    await env.service.freezePromptConfig(admin, created.id, { reason: 'Siap pilot' })
    await expect(
      env.service.updatePromptConfig(admin, created.id, { isActive: false })
    ).rejects.toThrow(ForbiddenError)
    await expect(
      env.service.softDeletePromptConfig(admin, created.id, { reason: 'Arsip' })
    ).rejects.toThrow(ForbiddenError)
    expect(env.audits).toEqual(['prompt_configs.created', 'prompt_configs.frozen'])
  })
})
