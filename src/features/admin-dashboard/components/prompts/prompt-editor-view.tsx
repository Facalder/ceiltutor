'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createPromptConfigSchema, updatePromptConfigSchema } from '@/shared/prompts'
import {
  useCreatePromptConfigMutation,
  useFreezePromptConfigMutation,
  useLlmConfigsQuery,
  usePromptConfigDetailQuery,
  useSoftDeletePromptConfigMutation,
  useUpdatePromptConfigMutation
} from '../../hooks/use-admin-prompts-llm'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { PromptConfigDto } from '../../types'
import {
  buildEditorHeaderActions,
  buildEditorMetadata,
  EditorLoadGate,
  EditorStatusBadgeRow
} from '../shared/editor-command-helpers'
import {
  EditorCommandSidebar,
  EditorLifecycleDialogs,
  EditorPreviewDialog
} from '../shared/editor-dialogs'
import { EditorLocalDraftBanner, runEditorSubmit } from '../shared/editor-unsaved-dialog'
import { PromptEditorFields } from './prompt-editor-fields'
import {
  buildPromptLlmItems,
  buildPromptPayload,
  getInitialPromptState
} from './prompt-editor-helpers'
import { PromptPreviewPanel } from './prompt-preview-panel'

type PromptFormState = ReturnType<typeof getInitialPromptState>

function PromptEditorForm({ promptId, prompt }: { promptId?: string; prompt?: PromptConfigDto }) {
  const router = useRouter()
  const isCreate = !promptId
  const llmList = useLlmConfigsQuery({ page: 1, limit: 50 }).data?.items
  const createMutation = useCreatePromptConfigMutation()
  const updateMutation = useUpdatePromptConfigMutation()
  const freezeMutation = useFreezePromptConfigMutation()
  const deleteMutation = useSoftDeletePromptConfigMutation()
  const isFrozen = Boolean(prompt?.isFrozen)

  const llmItems = React.useMemo(() => buildPromptLlmItems(llmList), [llmList])

  const initialState = React.useMemo(() => getInitialPromptState(prompt), [prompt])
  const [values, setValues] = React.useState<PromptFormState>(initialState)
  const [isDirty, setIsDirty] = React.useState(false)
  const [freezeOpen, setFreezeOpen] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<PromptFormState>({
    scope: 'admin-prompt',
    entityId: promptId ?? 'new',
    isDirty,
    isFrozen
  })
  const isPending = createMutation.isPending || updateMutation.isPending
  const setField =
    <K extends keyof PromptFormState>(key: K) =>
    (value: PromptFormState[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }))
      setIsDirty(true)
    }

  const handleConfirmDiscard = () => {
    const exitHref = draftGuard.pendingExitHref
    draftGuard.clearLocalDraft()
    setValues(initialState)
    setFieldErrors({})
    setSubmitError(null)
    setIsDirty(false)
    draftGuard.closeConfirm()
    if (exitHref) router.push(exitHref)
  }

  const savePrompt = async (asDraft = false) => {
    const nextValues = asDraft ? { ...values, isActive: false } : values
    const payload = buildPromptPayload(nextValues)
    const schema = isCreate ? createPromptConfigSchema : updatePromptConfigSchema
    const invalid = validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali template prompt sebelum menyimpan.',
      snapshot: nextValues,
      setFieldErrors,
      setSubmitError,
      saveLocalDraft: draftGuard.saveLocalDraft,
      clearLocalDraft: draftGuard.clearLocalDraft,
      setIsDirty,
      closeConfirm: draftGuard.closeConfirm,
      pendingExitHref: draftGuard.pendingExitHref,
      navigate: (href) => router.push(href),
      saveServer: async () => {
        if (isCreate) {
          const created = await createMutation.mutateAsync(createPromptConfigSchema.parse(payload))
          return {
            redirectHref: `/dashboard/admin/prompts/${created.id}`,
            toastTitle: 'Prompt dibuat',
            toastMessage: `${created.version} berhasil disimpan.`
          }
        }
        if (!promptId) throw new Error('ID prompt tidak tersedia')
        await updateMutation.mutateAsync({
          promptId,
          input: updatePromptConfigSchema.parse(payload)
        })
        setValues(nextValues)
        return {
          toastTitle: 'Prompt diperbarui',
          toastMessage: `${payload.version} berhasil disimpan.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/prompts"
        backLabel="Kembali ke Prompt Tutor"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/prompts')}
        title={isCreate ? 'Buat Konfigurasi Prompt' : `Prompt ${prompt?.version ?? ''}`}
        statusBadge={
          <EditorStatusBadgeRow
            isCreate={isCreate}
            isActive={values.isActive}
            isFrozen={isFrozen}
          />
        }
        description="Sunting template instruksi Stage 1 extractor, Stage 2 treatment, dan sistem kontrol baseline."
        moreActions={buildEditorHeaderActions({
          entityId: prompt?.id,
          isCreate,
          isFrozen,
          onArchive: () => setArchiveOpen(true)
        })}
        metadata={buildEditorMetadata(prompt)}
      />

      <EditorLocalDraftBanner
        visible={draftGuard.hasLocalDraft && !isFrozen && !isDirty}
        onRestore={() =>
          draftGuard.restoreLocalDraft((d) => {
            setValues(d)
            setIsDirty(true)
          })
        }
        onDelete={draftGuard.clearLocalDraft}
      />

      {isFrozen ? (
        <Alert variant="info">
          <LockSimpleIcon aria-hidden="true" />
          <AlertTitle>Konfigurasi Prompt Telah Dibekukan</AlertTitle>
          <AlertDescription>Template prompt terkunci dalam mode baca saja.</AlertDescription>
        </Alert>
      ) : null}

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!isFrozen) void savePrompt(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isFrozen={isFrozen}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Prompt"
              backHref="/dashboard/admin/prompts"
              isActive={values.isActive}
              onToggleActive={() => {
                setValues((p) => ({ ...p, isActive: !p.isActive }))
                setIsDirty(true)
              }}
              onFreeze={() => setFreezeOpen(true)}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
              preview={
                !isCreate && promptId
                  ? { buttonLabel: 'Pratinjau Rakitan Prompt', onOpen: () => setPreviewOpen(true) }
                  : undefined
              }
            />
          }
        >
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
          <PromptEditorFields
            version={values.version}
            setVersion={setField('version')}
            defaultLlmConfigId={values.defaultLlmConfigId}
            setDefaultLlmConfigId={setField('defaultLlmConfigId')}
            llmItems={llmItems}
            stage1SystemPrompt={values.stage1SystemPrompt}
            setStage1SystemPrompt={setField('stage1SystemPrompt')}
            stage2TreatmentPrompt={values.stage2TreatmentPrompt}
            setStage2TreatmentPrompt={setField('stage2TreatmentPrompt')}
            controlSystemPrompt={values.controlSystemPrompt}
            setControlSystemPrompt={setField('controlSystemPrompt')}
            isActive={values.isActive}
            setIsActive={setField('isActive')}
            isFrozen={isFrozen}
            fieldErrors={fieldErrors}
          />
        </WorkspaceSplitBody>
      </Form>

      {!isCreate && promptId ? (
        <EditorPreviewDialog
          open={previewOpen}
          onOpenChange={setPreviewOpen}
          title={`Pratinjau Rakitan ${prompt?.version ?? ''}`}
          description="Simulasi substitusi direktif ceiling HC0-HC3 ke template Stage 2."
        >
          <PromptPreviewPanel promptId={promptId} />
        </EditorPreviewDialog>
      ) : null}

      <EditorLifecycleDialogs
        entityLabel={prompt?.version ?? 'Prompt'}
        freezeOpen={freezeOpen}
        onFreezeOpenChange={setFreezeOpen}
        freezeDescription="Setelah dibekukan, template prompt tidak dapat diubah lagi."
        isFreezePending={freezeMutation.isPending}
        onConfirmFreeze={async ({ reason }) => {
          if (!promptId) return
          await freezeMutation.mutateAsync({ promptId, input: { reason: reason || undefined } })
          notify.success('Prompt dibekukan', 'Template prompt kini terkunci permanen.')
        }}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Konfigurasi prompt akan dipindahkan ke Arsip Trash dan dapat dipulihkan sebelum masa retensi berakhir."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!promptId) return
          await deleteMutation.mutateAsync({ promptId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Prompt diarsipkan', 'Prompt dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/prompts')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: draftGuard.handleUnsavedOpenChange,
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void savePrompt(true)
        }}
      />
    </>
  )
}

export function PromptEditorView({ promptId }: { promptId?: string }) {
  const isCreate = !promptId
  const detailQuery = usePromptConfigDetailQuery(promptId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat konfigurasi prompt"
    >
      <PromptEditorForm
        key={`${detailQuery.data?.id ?? 'new'}-${detailQuery.data?.isFrozen ?? false}`}
        promptId={promptId}
        prompt={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
