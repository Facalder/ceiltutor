'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createConsentProtocolSchema, updateConsentProtocolSchema } from '@/shared/consent'
import {
  useConsentProtocolDetailQuery,
  useCreateConsentProtocolMutation,
  useFreezeConsentProtocolMutation,
  useSoftDeleteConsentProtocolMutation,
  useUpdateConsentProtocolMutation
} from '../../hooks/use-admin-instruments'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { AdminConsentProtocolDto } from '../../types'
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
import { buildConsentPayload, getInitialConsentState } from './consent-editor-helpers'
import { ConsentPreviewContent } from './consent-preview-card'
import { ConsentProtocolFields } from './consent-protocol-fields'

type ConsentFormState = ReturnType<typeof getInitialConsentState>

function ConsentEditorForm({
  protocolId,
  protocol
}: {
  protocolId?: string
  protocol?: AdminConsentProtocolDto
}) {
  const router = useRouter()
  const isCreate = !protocolId
  const createMutation = useCreateConsentProtocolMutation()
  const updateMutation = useUpdateConsentProtocolMutation()
  const freezeMutation = useFreezeConsentProtocolMutation()
  const deleteMutation = useSoftDeleteConsentProtocolMutation()
  const isFrozen = Boolean(protocol?.isFrozen)

  const initialState = React.useMemo(() => getInitialConsentState(protocol), [protocol])
  const [values, setValues] = React.useState<ConsentFormState>(initialState)
  const [isDirty, setIsDirty] = React.useState(false)
  const [freezeOpen, setFreezeOpen] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<ConsentFormState>({
    scope: 'admin-consent',
    entityId: protocolId ?? 'new',
    isDirty,
    isFrozen
  })
  const isPending = createMutation.isPending || updateMutation.isPending
  const setField =
    <K extends keyof ConsentFormState>(key: K) =>
    (value: ConsentFormState[K]) => {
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

  const saveConsent = async (asDraft = false) => {
    const nextValues = asDraft ? { ...values, isActive: false } : values
    const payload = buildConsentPayload(nextValues)
    const schema = isCreate ? createConsentProtocolSchema : updateConsentProtocolSchema
    const invalid = validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali isian protokol sebelum menyimpan.',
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
          const created = await createMutation.mutateAsync(
            createConsentProtocolSchema.parse(payload)
          )
          return {
            redirectHref: `/dashboard/admin/consent/${created.id}`,
            toastTitle: 'Protokol dibuat',
            toastMessage: `${created.version} berhasil disimpan.`
          }
        }
        if (!protocolId) throw new Error('ID protokol tidak tersedia')
        await updateMutation.mutateAsync({
          protocolId,
          input: updateConsentProtocolSchema.parse(payload)
        })
        setValues(nextValues)
        return {
          toastTitle: 'Protokol diperbarui',
          toastMessage: `${payload.version} berhasil disimpan.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/consent"
        backLabel="Kembali ke Protokol Consent"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/consent')}
        title={isCreate ? 'Buat Protokol Informed Consent' : `Protokol ${protocol?.version ?? ''}`}
        statusBadge={
          <EditorStatusBadgeRow
            isCreate={isCreate}
            isActive={values.isActive}
            isFrozen={isFrozen}
          />
        }
        description="Naskah persetujuan partisipasi penelitian yang dibaca mahasiswa sebelum memulai."
        moreActions={buildEditorHeaderActions({
          entityId: protocol?.id,
          isCreate,
          isFrozen,
          onArchive: () => setArchiveOpen(true)
        })}
        metadata={buildEditorMetadata(protocol)}
      />

      <EditorLocalDraftBanner
        visible={draftGuard.hasLocalDraft && !isFrozen && !isDirty}
        onRestore={() => {
          if (!draftGuard.localDraft) return
          setValues(draftGuard.localDraft)
          draftGuard.dismissLocalDraft()
          setIsDirty(true)
        }}
        onDelete={draftGuard.clearLocalDraft}
      />

      {isFrozen ? (
        <Alert variant="info">
          <LockSimpleIcon aria-hidden="true" />
          <AlertTitle>Protokol Consent Telah Dibekukan</AlertTitle>
          <AlertDescription>
            Naskah persetujuan etis terkunci dalam mode baca saja.
          </AlertDescription>
        </Alert>
      ) : null}

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!isFrozen) void saveConsent(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isFrozen={isFrozen}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Protokol"
              backHref="/dashboard/admin/consent"
              isActive={values.isActive}
              onToggleActive={() => {
                setValues((p) => ({ ...p, isActive: !p.isActive }))
                setIsDirty(true)
              }}
              onFreeze={() => setFreezeOpen(true)}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
              preview={{
                buttonLabel: 'Pratinjau Tampilan Peserta',
                onOpen: () => setPreviewOpen(true)
              }}
            />
          }
        >
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
          <ConsentProtocolFields
            version={values.version}
            onVersionChange={setField('version')}
            isActive={values.isActive}
            onIsActiveChange={setField('isActive')}
            title={values.title}
            onTitleChange={setField('title')}
            contentMarkdown={values.contentMarkdown}
            onContentMarkdownChange={setField('contentMarkdown')}
            isFrozen={isFrozen}
            fieldErrors={fieldErrors}
          />
        </WorkspaceSplitBody>
      </Form>

      <EditorPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        title="Pratinjau Lembar Informed Consent"
        description="Tampilan baca terukur (~65 karakter per baris) seperti pada gerbang persetujuan mahasiswa."
      >
        <ConsentPreviewContent title={values.title} contentMarkdown={values.contentMarkdown} />
      </EditorPreviewDialog>

      <EditorLifecycleDialogs
        entityLabel={protocol?.version ?? 'Protokol'}
        freezeOpen={freezeOpen}
        onFreezeOpenChange={setFreezeOpen}
        freezeDescription="Setelah dibekukan, naskah persetujuan etis tidak dapat disunting lagi."
        isFreezePending={freezeMutation.isPending}
        onConfirmFreeze={async ({ reason }) => {
          if (!protocolId) return
          await freezeMutation.mutateAsync({ protocolId, input: { reason: reason || undefined } })
          notify.success('Protokol dibekukan', 'Protokol terkunci permanen.')
        }}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Protokol consent akan dipindahkan ke Arsip Trash dan dapat dipulihkan sebelum masa retensi berakhir."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!protocolId) return
          await deleteMutation.mutateAsync({ protocolId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Protokol diarsipkan', 'Protokol dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/consent')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: (open) => {
            if (!open) draftGuard.closeConfirm()
          },
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void saveConsent(true)
        }}
      />
    </>
  )
}

export function ConsentEditorView({ protocolId }: { protocolId?: string }) {
  const isCreate = !protocolId
  const detailQuery = useConsentProtocolDetailQuery(protocolId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat protokol consent"
    >
      <ConsentEditorForm
        key={`${detailQuery.data?.id ?? 'new'}-${detailQuery.data?.isFrozen ?? false}`}
        protocolId={protocolId}
        protocol={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
