'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createLlmConfigSchema, updateLlmConfigSchema } from '@/shared/llm'
import type { LlmFormValues } from '../../admin-ui.types'
import {
  useCreateLlmConfigMutation,
  useFreezeLlmConfigMutation,
  useLlmConfigDetailQuery,
  useSoftDeleteLlmConfigMutation,
  useUpdateLlmConfigMutation
} from '../../hooks/use-admin-prompts-llm'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { LlmConfigDto } from '../../types'
import {
  buildEditorHeaderActions,
  buildEditorMetadata,
  EditorLoadGate,
  EditorStatusBadgeRow
} from '../shared/editor-command-helpers'
import { EditorCommandSidebar, EditorLifecycleDialogs } from '../shared/editor-dialogs'
import { EditorLocalDraftBanner, runEditorSubmit } from '../shared/editor-unsaved-dialog'
import { LlmEditorFields } from './llm-editor-fields'
import { buildLlmPayload, mapLlmToFormValues } from './llm-editor-helpers'

function LlmEditorForm({ llmId, llm }: { llmId?: string; llm?: LlmConfigDto }) {
  const router = useRouter()
  const isCreate = !llmId
  const createMutation = useCreateLlmConfigMutation()
  const updateMutation = useUpdateLlmConfigMutation()
  const freezeMutation = useFreezeLlmConfigMutation()
  const deleteMutation = useSoftDeleteLlmConfigMutation()
  const isFrozen = Boolean(llm?.isFrozen)

  const initialValues = React.useMemo(() => mapLlmToFormValues(llm), [llm])
  const [values, setValues] = React.useState<LlmFormValues>(initialValues)
  const [isDirty, setIsDirty] = React.useState(false)
  const [freezeOpen, setFreezeOpen] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<LlmFormValues>({
    scope: 'admin-llm',
    entityId: llmId ?? 'new',
    isDirty,
    isFrozen
  })
  const isPending = createMutation.isPending || updateMutation.isPending
  const setField =
    <K extends keyof LlmFormValues>(key: K) =>
    (value: LlmFormValues[K]) => {
      setValues((prev) => ({ ...prev, [key]: value }))
      setIsDirty(true)
    }

  const handleConfirmDiscard = () => {
    const exitHref = draftGuard.pendingExitHref
    draftGuard.clearLocalDraft()
    setValues(initialValues)
    setFieldErrors({})
    setSubmitError(null)
    setIsDirty(false)
    draftGuard.closeConfirm()
    if (exitHref) router.push(exitHref)
  }

  const handleRestoreDraft = () => {
    if (!draftGuard.localDraft) return
    setValues(draftGuard.localDraft)
    draftGuard.dismissLocalDraft()
    setIsDirty(true)
  }

  const saveLlm = async (asDraft = false) => {
    const nextValues = asDraft ? { ...values, isActive: false } : values
    const payload = buildLlmPayload(nextValues)
    const schema = isCreate ? createLlmConfigSchema : updateLlmConfigSchema
    const invalid = validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali parameter model LLM sebelum menyimpan.',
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
          const created = await createMutation.mutateAsync(createLlmConfigSchema.parse(payload))
          return {
            redirectHref: `/dashboard/admin/llm/${created.id}`,
            toastTitle: 'Model LLM dibuat',
            toastMessage: `${created.name} berhasil ditambahkan.`
          }
        }
        if (!llmId) throw new Error('ID model LLM tidak tersedia')
        await updateMutation.mutateAsync({ llmId, input: updateLlmConfigSchema.parse(payload) })
        setValues(nextValues)
        return {
          toastTitle: 'Model LLM diperbarui',
          toastMessage: `${payload.name} berhasil disimpan.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/llm"
        backLabel="Kembali ke Model LLM"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/llm')}
        title={isCreate ? 'Tambah Konfigurasi Model LLM' : `Model ${llm?.name ?? ''}`}
        statusBadge={
          <EditorStatusBadgeRow
            isCreate={isCreate}
            isActive={values.isActive}
            isFrozen={isFrozen}
          />
        }
        description="Konfigurasi model Google Gemini, parameter determinisme sampling, dan batas konkurensi."
        moreActions={buildEditorHeaderActions({
          entityId: llm?.id,
          isCreate,
          isFrozen,
          onArchive: () => setArchiveOpen(true)
        })}
        metadata={buildEditorMetadata(llm)}
      />

      <EditorLocalDraftBanner
        visible={draftGuard.hasLocalDraft && !isFrozen && !isDirty}
        onRestore={handleRestoreDraft}
        onDelete={draftGuard.clearLocalDraft}
      />

      {isFrozen ? (
        <Alert variant="info">
          <LockSimpleIcon aria-hidden="true" />
          <AlertTitle>Konfigurasi Model Telah Dibekukan</AlertTitle>
          <AlertDescription>Parameter model terkunci dalam mode baca saja.</AlertDescription>
        </Alert>
      ) : null}

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!isFrozen) void saveLlm(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isFrozen={isFrozen}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Model LLM"
              backHref="/dashboard/admin/llm"
              isActive={values.isActive}
              onToggleActive={() => {
                setValues((p) => ({ ...p, isActive: !p.isActive }))
                setIsDirty(true)
              }}
              onFreeze={() => setFreezeOpen(true)}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
            />
          }
        >
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
          <LlmEditorFields
            name={values.name}
            setName={setField('name')}
            version={values.version}
            setVersion={setField('version')}
            modelId={values.modelId}
            setModelId={setField('modelId')}
            apiKeyEnvKey={values.apiKeyEnvKey}
            setApiKeyEnvKey={setField('apiKeyEnvKey')}
            temperature={values.temperature}
            setTemperature={setField('temperature')}
            topP={values.topP}
            setTopP={setField('topP')}
            maxOutputTokens={values.maxOutputTokens}
            setMaxOutputTokens={setField('maxOutputTokens')}
            timeoutMs={values.timeoutMs}
            setTimeoutMs={setField('timeoutMs')}
            maxConcurrency={values.maxConcurrency}
            setMaxConcurrency={setField('maxConcurrency')}
            priority={values.priority}
            setPriority={setField('priority')}
            thinkingLevel={values.thinkingLevel}
            setThinkingLevel={setField('thinkingLevel')}
            thinkingBudget={values.thinkingBudget}
            setThinkingBudget={setField('thinkingBudget')}
            structuredOutputs={values.structuredOutputs}
            setStructuredOutputs={setField('structuredOutputs')}
            isActive={values.isActive}
            setIsActive={setField('isActive')}
            isFrozen={isFrozen}
            fieldErrors={fieldErrors}
          />
        </WorkspaceSplitBody>
      </Form>

      <EditorLifecycleDialogs
        entityLabel={llm?.name ?? 'Model LLM'}
        freezeOpen={freezeOpen}
        onFreezeOpenChange={setFreezeOpen}
        freezeDescription="Setelah dibekukan, parameter model ini terkunci permanen."
        isFreezePending={freezeMutation.isPending}
        onConfirmFreeze={async ({ reason }) => {
          if (!llmId) return
          await freezeMutation.mutateAsync({ llmId, input: { reason: reason || undefined } })
          notify.success('Model dibekukan', 'Konfigurasi model terkunci permanen.')
        }}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Konfigurasi model LLM akan dipindahkan ke Arsip Trash dan dapat dipulihkan sebelum masa retensi berakhir."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!llmId) return
          await deleteMutation.mutateAsync({ llmId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Model diarsipkan', 'Konfigurasi model dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/llm')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: (open) => {
            if (!open) draftGuard.closeConfirm()
          },
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void saveLlm(true)
        }}
      />
    </>
  )
}

export function LlmEditorView({ llmId }: { llmId?: string }) {
  const isCreate = !llmId
  const detailQuery = useLlmConfigDetailQuery(llmId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat model LLM"
    >
      <LlmEditorForm
        key={`${detailQuery.data?.id ?? 'new'}-${detailQuery.data?.isFrozen ?? false}`}
        llmId={llmId}
        llm={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
