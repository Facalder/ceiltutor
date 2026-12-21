'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createTamInstrumentSchema, updateTamInstrumentSchema } from '@/shared/tam'
import {
  useCreateTamInstrumentMutation,
  useFreezeTamInstrumentMutation,
  useSoftDeleteTamInstrumentMutation,
  useTamInstrumentDetailQuery,
  useUpdateTamInstrumentMutation
} from '../../hooks/use-admin-instruments'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { AdminTamInstrumentDto } from '../../types'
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
import { buildTamSubmitPayload, getInitialTamState } from './tam-editor-helpers'
import { TamMetadataCard } from './tam-metadata-card'
import { TamPreviewList, TamQuestionsFields } from './tam-questions-fields'

type TamFormState = ReturnType<typeof getInitialTamState>

function TamEditorForm({
  instrumentId,
  instrument
}: {
  instrumentId?: string
  instrument?: AdminTamInstrumentDto
}) {
  const router = useRouter()
  const isCreate = !instrumentId
  const createMutation = useCreateTamInstrumentMutation()
  const updateMutation = useUpdateTamInstrumentMutation()
  const freezeMutation = useFreezeTamInstrumentMutation()
  const deleteMutation = useSoftDeleteTamInstrumentMutation()
  const isFrozen = Boolean(instrument?.isFrozen)

  const initialState = React.useMemo(() => getInitialTamState(instrument), [instrument])
  const [values, setValues] = React.useState<TamFormState>(initialState)
  const [isDirty, setIsDirty] = React.useState(false)
  const [freezeOpen, setFreezeOpen] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<TamFormState>({
    scope: 'admin-tam',
    entityId: instrumentId ?? 'new',
    isDirty,
    isFrozen
  })
  const isPending = createMutation.isPending || updateMutation.isPending
  const setField =
    <K extends keyof TamFormState>(key: K) =>
    (value: TamFormState[K]) => {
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

  const saveTam = async (asDraft = false) => {
    const nextValues = asDraft ? { ...values, isActive: false } : values
    const { invalidLabels, payload } = buildTamSubmitPayload(nextValues)
    const schema = isCreate ? createTamInstrumentSchema : updateTamInstrumentSchema
    const invalid =
      invalidLabels || !payload
        ? { fields: { scaleLabels: 'Format JSON label skala Likert tidak valid.' } }
        : validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali isian skala dan butir pernyataan sebelum menyimpan.',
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
          const created = await createMutation.mutateAsync(createTamInstrumentSchema.parse(payload))
          return {
            redirectHref: `/dashboard/admin/tam/${created.id}`,
            toastTitle: 'Instrumen dibuat',
            toastMessage: `${created.version} berhasil disimpan.`
          }
        }
        if (!instrumentId) throw new Error('ID instrumen tidak tersedia')
        await updateMutation.mutateAsync({
          instrumentId,
          input: updateTamInstrumentSchema.parse(payload)
        })
        setValues(nextValues)
        return {
          toastTitle: 'Instrumen diperbarui',
          toastMessage: `${payload?.version ?? nextValues.version} berhasil disimpan.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/tam"
        backLabel="Kembali ke Instrumen TAM"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/tam')}
        title={isCreate ? 'Buat Instrumen TAM' : `Instrumen ${instrument?.version ?? ''}`}
        statusBadge={
          <EditorStatusBadgeRow
            isCreate={isCreate}
            isActive={values.isActive}
            isFrozen={isFrozen}
          />
        }
        description="Konfigurasi skala Likert serta daftar butir pernyataan PU dan PEOU pasca-sesi."
        moreActions={buildEditorHeaderActions({
          entityId: instrument?.id,
          isCreate,
          isFrozen,
          onArchive: () => setArchiveOpen(true)
        })}
        metadata={buildEditorMetadata(instrument)}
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
          <AlertTitle>Instrumen Telah Dibekukan</AlertTitle>
          <AlertDescription>Butir kuesioner terkunci dalam mode baca saja.</AlertDescription>
        </Alert>
      ) : null}

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!isFrozen) void saveTam(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isFrozen={isFrozen}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Instrumen TAM"
              backHref="/dashboard/admin/tam"
              isActive={values.isActive}
              onToggleActive={() => {
                setValues((p) => ({ ...p, isActive: !p.isActive }))
                setIsDirty(true)
              }}
              onFreeze={() => setFreezeOpen(true)}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
              preview={{ buttonLabel: 'Pratinjau Kuesioner', onOpen: () => setPreviewOpen(true) }}
            />
          }
        >
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
          <TamMetadataCard
            version={values.version}
            setVersion={setField('version')}
            scaleMin={values.scaleMin}
            setScaleMin={setField('scaleMin')}
            scaleMax={values.scaleMax}
            setScaleMax={setField('scaleMax')}
            title={values.title}
            setTitle={setField('title')}
            isActive={values.isActive}
            setIsActive={setField('isActive')}
            description={values.description}
            setDescription={setField('description')}
            scaleLabelsJson={values.scaleLabelsJson}
            setScaleLabelsJson={setField('scaleLabelsJson')}
            isFrozen={isFrozen}
            fieldErrors={fieldErrors}
          />
          <TamQuestionsFields
            questions={values.questions}
            readOnly={isFrozen}
            errorText={fieldErrors.questions}
            onChange={setField('questions')}
          />
        </WorkspaceSplitBody>
      </Form>

      <EditorPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title={values.title.trim() || 'Pratinjau Kuesioner TAM'}
        description={
          values.description.trim() || `Skala Likert ${values.scaleMin} sampai ${values.scaleMax}.`
        }
      >
        <TamPreviewList questions={values.questions} />
      </EditorPreviewDialog>

      <EditorLifecycleDialogs
        entityLabel={instrument?.version ?? 'Instrumen TAM'}
        freezeOpen={freezeOpen}
        onFreezeOpenChange={setFreezeOpen}
        freezeDescription="Setelah dibekukan, butir pertanyaan dan skala tidak dapat diubah lagi."
        isFreezePending={freezeMutation.isPending}
        onConfirmFreeze={async ({ reason }) => {
          if (!instrumentId) return
          await freezeMutation.mutateAsync({ instrumentId, input: { reason: reason || undefined } })
          notify.success('Instrumen dibekukan', 'Instrumen TAM terkunci permanen.')
        }}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Instrumen TAM akan dipindahkan ke Arsip Trash dan dapat dipulihkan sebelum masa retensi berakhir."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!instrumentId) return
          await deleteMutation.mutateAsync({ instrumentId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Instrumen diarsipkan', 'Instrumen TAM dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/tam')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: draftGuard.handleUnsavedOpenChange,
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void saveTam(true)
        }}
      />
    </>
  )
}

export function TamEditorView({ instrumentId }: { instrumentId?: string }) {
  const isCreate = !instrumentId
  const detailQuery = useTamInstrumentDetailQuery(instrumentId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat instrumen TAM"
    >
      <TamEditorForm
        key={`${detailQuery.data?.id ?? 'new'}-${detailQuery.data?.isFrozen ?? false}`}
        instrumentId={instrumentId}
        instrument={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
