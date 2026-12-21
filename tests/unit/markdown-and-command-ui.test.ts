import { describe, expect, it, vi } from 'vitest'
import {
  clampLoadingProgress,
  LOADING_STATUS_MESSAGES,
  resolveLoadingStatusLabel
} from '@/components/ui/loading-status'
import {
  isSafeMarkdownHref,
  normalizeMarkdownOutput,
  transformSafeMarkdownUrl
} from '@/components/ui/markdown-editor/markdown-safety'
import {
  buildEditorEntryActions,
  buildEditorHeaderActions,
  buildEditorMetadata
} from '@/features/admin-dashboard/components/shared/editor-command-helpers'
import { runEditorSaveAsDraft } from '@/features/admin-dashboard/components/shared/editor-unsaved-dialog'
import { createConsentProtocolSchema } from '@/shared/consent'
import { createProblemSchema } from '@/shared/problems'
import { createPromptConfigSchema, PROMPT_PLACEHOLDER_POLICY_DIRECTIVE } from '@/shared/prompts'
import { createTamInstrumentSchema } from '@/shared/tam'

describe('markdown safety helpers', () => {
  it('menerima skema aman dan menolak skema berbahaya', () => {
    expect(isSafeMarkdownHref('https://go.dev/doc/')).toBe(true)
    expect(isSafeMarkdownHref('http://localhost:3000/lab')).toBe(true)
    expect(isSafeMarkdownHref('mailto:dosen@ceiltutor.test')).toBe(true)
    expect(isSafeMarkdownHref('#bagian-1')).toBe(true)
    expect(isSafeMarkdownHref('/lab/problems')).toBe(true)

    expect(isSafeMarkdownHref('javascript:alert(1)')).toBe(false)
    expect(isSafeMarkdownHref('  JAVASCRIPT:alert(1) ')).toBe(false)
    expect(isSafeMarkdownHref('data:text/html,<script>alert(1)</script>')).toBe(false)
    expect(isSafeMarkdownHref('vbscript:msgbox(1)')).toBe(false)
    expect(isSafeMarkdownHref('//evil.example.com')).toBe(false)
    expect(isSafeMarkdownHref('https://example.com\njavascript:alert(1)')).toBe(false)
  })

  it('transformSafeMarkdownUrl mengosongkan URL tidak aman', () => {
    expect(transformSafeMarkdownUrl('https://ceiltutor.test')).toBe('https://ceiltutor.test')
    expect(transformSafeMarkdownUrl('javascript:void(0)')).toBe('')
  })

  it('normalizeMarkdownOutput menormalkan CRLF dan newline ekor', () => {
    expect(normalizeMarkdownOutput('Baris 1\r\n\r\n```go\r\nfunc main() {}\r\n```\n\n')).toBe(
      'Baris 1\n\n```go\nfunc main() {}\n```'
    )
  })
})

describe('editor command & header helpers', () => {
  it('buildEditorMetadata membangun daftar metadata sesuai timestamp yang tersedia', () => {
    const meta = buildEditorMetadata({
      id: 'prob-123',
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-02T09:30:00.000Z',
      frozenAt: null
    })
    expect(meta.map((item) => item.id)).toEqual(['meta-updated', 'meta-created', 'meta-id'])
    expect(meta[2]).toEqual({
      id: 'meta-id',
      label: 'ID Dokumen',
      value: 'prob-123',
      mono: true
    })
  })

  it('buildEditorHeaderActions menyembunyikan arsip pada mode create dan frozen', () => {
    const onArchive = vi.fn()
    expect(buildEditorHeaderActions({ entityId: undefined, isCreate: true, onArchive })).toEqual([])
    const frozenGroups = buildEditorHeaderActions({
      entityId: 'p1',
      isCreate: false,
      isFrozen: true,
      onArchive
    })
    expect(frozenGroups.map((group) => group.id)).toEqual(['header-primary'])

    const draftGroups = buildEditorHeaderActions({
      entityId: 'p1',
      isCreate: false,
      isFrozen: false,
      onArchive
    })
    expect(draftGroups.map((group) => group.id)).toEqual(['header-primary', 'header-danger'])
  })

  it('buildEditorEntryActions mengembalikan menu kosong saat frozen dan mematikan discard saat bersih', () => {
    expect(
      buildEditorEntryActions({
        isCreate: false,
        isFrozen: true,
        isDirty: false,
        onDiscard: vi.fn()
      })
    ).toEqual([])

    const groups = buildEditorEntryActions({
      isCreate: false,
      isFrozen: false,
      isDirty: false,
      isActive: true,
      onToggleActive: vi.fn(),
      onFreeze: vi.fn(),
      onArchive: vi.fn(),
      onDiscard: vi.fn()
    })
    expect(groups).toHaveLength(2)
    expect(groups[0]?.items.map((item) => item.label)).toEqual([
      'Tandai Nonaktif (Draf)',
      'Bekukan Permanen'
    ])
    expect(groups[1]?.items[0]?.disabled).toBe(true)
  })
})

describe('unlimited content schemas & save-as-draft flow', () => {
  it('menerima deskripsi, markdown, kode, dan prompt di atas 25.000 karakter', () => {
    const longText = 'A'.repeat(25000)

    expect(
      createProblemSchema.safeParse({
        code: 'GO_LONG_01',
        version: 'v1.0.0',
        title: 'Uji Panjang Deskripsi',
        language: 'go',
        meetingNumber: 1,
        topic: 'Slice',
        bugCategory: 'Boundary',
        description: longText,
        starterCode: longText,
        referenceFaultLocation: longText,
        referenceSolution: longText,
        testCases: [{ input: longText, expectedOutput: longText, actualOutput: longText }],
        isActive: false
      }).success
    ).toBe(true)

    expect(
      createConsentProtocolSchema.safeParse({
        version: 'consent-v1',
        title: 'Protokol Panjang',
        contentMarkdown: longText,
        isActive: false
      }).success
    ).toBe(true)

    expect(
      createTamInstrumentSchema.safeParse({
        version: 'tam-v1',
        title: 'Instrumen Panjang',
        description: longText,
        scaleMin: 1,
        scaleMax: 7,
        scaleLabels: { '1': 'Rendah', '7': 'Tinggi' },
        questions: [
          {
            construct: 'PU',
            itemCode: 'PU1',
            promptText: longText,
            displayOrder: 1,
            isRequired: true
          }
        ],
        isActive: false
      }).success
    ).toBe(true)

    expect(
      createPromptConfigSchema.safeParse({
        version: 'prompt-v1',
        defaultLlmConfigId: null,
        stage1SystemPrompt: longText,
        stage2TreatmentPrompt: `${longText}\n${PROMPT_PLACEHOLDER_POLICY_DIRECTIVE}`,
        controlSystemPrompt: longText,
        isActive: false
      }).success
    ).toBe(true)
  })

  it('runEditorSaveAsDraft menyimpan ke server jika valid atau fallback ke draf lokal jika belum lengkap', async () => {
    const navigate = vi.fn()
    const clearLocalDraft = vi.fn()
    const saveLocalDraft = vi.fn(() => true)
    const setIsDirty = vi.fn()
    const closeConfirm = vi.fn()

    await runEditorSaveAsDraft({
      isValid: false,
      snapshot: { title: 'Sebagian' },
      saveServerDraft: vi.fn(),
      saveLocalDraft,
      clearLocalDraft,
      setIsDirty,
      closeConfirm,
      pendingExitHref: '/dashboard/admin/problems',
      navigate,
      onError: vi.fn()
    })

    expect(saveLocalDraft).toHaveBeenCalledWith({ title: 'Sebagian' })
    expect(setIsDirty).toHaveBeenCalledWith(false)
    expect(navigate).toHaveBeenCalledWith('/dashboard/admin/problems')

    const saveServerDraft = vi.fn(async () => '/dashboard/admin/problems/123')
    await runEditorSaveAsDraft({
      isValid: true,
      snapshot: { title: 'Lengkap' },
      saveServerDraft,
      saveLocalDraft,
      clearLocalDraft,
      setIsDirty,
      closeConfirm,
      pendingExitHref: null,
      navigate,
      onError: vi.fn()
    })

    expect(saveServerDraft).toHaveBeenCalledOnce()
    expect(clearLocalDraft).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith('/dashboard/admin/problems/123')
  })
})

describe('LoadingStatus helpers', () => {
  it('menyediakan pesan preset dan menjepit persentase progress 0-100', () => {
    expect(LOADING_STATUS_MESSAGES.fetching).toBe('Data sedang diambil…')
    expect(resolveLoadingStatusLabel('filtering')).toBe('Menerapkan pencarian dan filter…')
    expect(resolveLoadingStatusLabel('exporting', 'Mengunduh CSV…')).toBe('Mengunduh CSV…')
    expect(clampLoadingProgress(-12)).toBe(0)
    expect(clampLoadingProgress(67.6)).toBe(68)
    expect(clampLoadingProgress(150)).toBe(100)
    expect(clampLoadingProgress(Number.NaN)).toBe(0)
  })
})
