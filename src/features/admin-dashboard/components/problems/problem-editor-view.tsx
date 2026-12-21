'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createProblemSchema, updateProblemSchema } from '@/shared/problems'
import {
  useAdminProblemDetailQuery,
  useCreateProblemMutation,
  useFreezeProblemMutation,
  useSoftDeleteProblemMutation,
  useUpdateProblemMutation
} from '../../hooks/use-admin-problems'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { AdminProblemDto } from '../../types'
import {
  buildEditorHeaderActions,
  buildEditorMetadata,
  EditorLoadGate,
  EditorStatusBadgeRow
} from '../shared/editor-command-helpers'
import { EditorCommandSidebar, EditorLifecycleDialogs } from '../shared/editor-dialogs'
import { EditorLocalDraftBanner, runEditorSubmit } from '../shared/editor-unsaved-dialog'
import { ProblemCodeFields } from './problem-code-fields'
import { buildProblemSubmitPayload, getInitialProblemState } from './problem-editor-helpers'
import { ProblemMetadataFields } from './problem-metadata-fields'
import { ProblemPreviewDialog } from './problem-preview-dialog'
import { ProblemTestCasesFields } from './problem-test-cases-fields'

type ProblemFormState = ReturnType<typeof getInitialProblemState>

function ProblemEditorForm({
  problemId,
  problem
}: {
  problemId?: string
  problem?: AdminProblemDto
}) {
  const router = useRouter()
  const isCreate = !problemId
  const createMutation = useCreateProblemMutation()
  const updateMutation = useUpdateProblemMutation()
  const freezeMutation = useFreezeProblemMutation()
  const deleteMutation = useSoftDeleteProblemMutation()
  const isFrozen = Boolean(problem?.isFrozen)

  const initialState = React.useMemo(() => getInitialProblemState(problem), [problem])
  const [formState, setFormState] = React.useState<ProblemFormState>(initialState)
  const [isDirty, setIsDirty] = React.useState(false)
  const [freezeOpen, setFreezeOpen] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [previewOpen, setPreviewOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<ProblemFormState>({
    scope: 'admin-problem',
    entityId: problemId ?? 'new',
    isDirty,
    isFrozen
  })
  const isPending = createMutation.isPending || updateMutation.isPending

  const handleConfirmDiscard = () => {
    const exitHref = draftGuard.pendingExitHref
    draftGuard.clearLocalDraft()
    setFormState(initialState)
    setFieldErrors({})
    setSubmitError(null)
    setIsDirty(false)
    draftGuard.closeConfirm()
    if (exitHref) router.push(exitHref)
  }

  const saveProblem = async (asDraft = false) => {
    const { snapshot, payload } = buildProblemSubmitPayload(formState, asDraft)
    const schema = isCreate ? createProblemSchema : updateProblemSchema
    const invalid = validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali isian yang ditandai sebelum menyimpan.',
      snapshot,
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
          const created = await createMutation.mutateAsync(createProblemSchema.parse(payload))
          return {
            redirectHref: `/dashboard/admin/problems/${created.id}`,
            toastTitle: 'Paket soal dibuat',
            toastMessage: `${created.code} berhasil ditambahkan.`
          }
        }
        if (!problemId) throw new Error('ID paket soal tidak tersedia')
        await updateMutation.mutateAsync({ problemId, input: updateProblemSchema.parse(payload) })
        setFormState(snapshot)
        return {
          toastTitle: 'Paket soal diperbarui',
          toastMessage: `${payload.code} berhasil disimpan.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/problems"
        backLabel="Kembali ke Paket Soal"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/problems')}
        title={isCreate ? 'Buat Paket Soal Baru' : `Paket Soal ${problem?.code ?? ''}`}
        statusBadge={
          <EditorStatusBadgeRow
            isCreate={isCreate}
            isActive={formState.metadata.isActive}
            isFrozen={isFrozen}
          />
        }
        description="Lengkapi skenario masalah, kode awal bermasalah, solusi referensi, dan kasus uji."
        moreActions={buildEditorHeaderActions({
          entityId: problem?.id,
          isCreate,
          isFrozen,
          onArchive: () => setArchiveOpen(true)
        })}
        metadata={buildEditorMetadata(problem)}
      />

      <EditorLocalDraftBanner
        visible={draftGuard.hasLocalDraft && !isFrozen && !isDirty}
        onRestore={() =>
          draftGuard.restoreLocalDraft((d) => {
            setFormState(d)
            setIsDirty(true)
          })
        }
        onDelete={draftGuard.clearLocalDraft}
      />

      {isFrozen ? (
        <Alert variant="info">
          <LockSimpleIcon aria-hidden="true" />
          <AlertTitle>Paket Soal Telah Dibekukan</AlertTitle>
          <AlertDescription>
            Konfigurasi ini terkunci dalam mode baca saja untuk menjaga konsistensi eksperimen.
          </AlertDescription>
        </Alert>
      ) : null}

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!isFrozen) void saveProblem(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isFrozen={isFrozen}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Paket Soal"
              backHref="/dashboard/admin/problems"
              isActive={formState.metadata.isActive}
              onToggleActive={() => {
                setFormState((p) => ({
                  ...p,
                  metadata: { ...p.metadata, isActive: !p.metadata.isActive }
                }))
                setIsDirty(true)
              }}
              onFreeze={() => setFreezeOpen(true)}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
              preview={{
                buttonLabel: 'Pratinjau Tampilan Mahasiswa',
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
          <ProblemMetadataFields
            values={formState.metadata}
            isFrozen={isFrozen}
            fieldErrors={fieldErrors}
            onChange={(k, v) => {
              setFormState((p) => ({ ...p, metadata: { ...p.metadata, [k]: v } }))
              setIsDirty(true)
            }}
          />
          <ProblemCodeFields
            language={formState.metadata.language}
            isFrozen={isFrozen}
            starterCode={formState.starterCode}
            referenceSolution={formState.referenceSolution}
            starterError={fieldErrors.starterCode}
            solutionError={fieldErrors.referenceSolution}
            onStarterCodeChange={(v) => {
              setFormState((p) => ({ ...p, starterCode: v }))
              setIsDirty(true)
            }}
            onReferenceSolutionChange={(v) => {
              setFormState((p) => ({ ...p, referenceSolution: v }))
              setIsDirty(true)
            }}
          />
          <ProblemTestCasesFields
            testCases={formState.testCases}
            readOnly={isFrozen}
            errorText={fieldErrors.testCases}
            onChange={(v) => {
              setFormState((p) => ({ ...p, testCases: v }))
              setIsDirty(true)
            }}
          />
        </WorkspaceSplitBody>
      </Form>

      <ProblemPreviewDialog
        open={previewOpen}
        onOpenChange={setPreviewOpen}
        metadata={formState.metadata}
        starterCode={formState.starterCode}
        testCases={formState.testCases}
      />

      <EditorLifecycleDialogs
        entityLabel={problem?.code ?? 'Paket Soal'}
        freezeOpen={freezeOpen}
        onFreezeOpenChange={setFreezeOpen}
        freezeDescription="Setelah dibekukan, paket soal ini tidak dapat diubah atau diarsipkan lagi."
        isFreezePending={freezeMutation.isPending}
        onConfirmFreeze={async ({ reason }) => {
          if (!problemId) return
          await freezeMutation.mutateAsync({ problemId, input: { reason: reason || undefined } })
          notify.success('Paket soal dibekukan', 'Status paket soal kini terkunci permanen.')
        }}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Paket soal akan dipindahkan ke Arsip Trash dan dapat dipulihkan sebelum masa retensi berakhir."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!problemId) return
          await deleteMutation.mutateAsync({ problemId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Paket soal diarsipkan', 'Paket soal dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/problems')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: draftGuard.handleUnsavedOpenChange,
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void saveProblem(true)
        }}
      />
    </>
  )
}

export function ProblemEditorView({ problemId }: { problemId?: string }) {
  const isCreate = !problemId
  const detailQuery = useAdminProblemDetailQuery(problemId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat paket soal"
    >
      <ProblemEditorForm
        key={`${detailQuery.data?.id ?? 'new'}-${detailQuery.data?.isFrozen ?? false}`}
        problemId={problemId}
        problem={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
