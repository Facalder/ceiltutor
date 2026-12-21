'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { LockSimpleIcon, SlidersHorizontalIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createPolicyConfigSchema, updatePolicyConfigSchema } from '@/shared/configs'
import {
  useCreatePolicyConfigMutation,
  useFreezePolicyConfigMutation,
  usePolicyConfigDetailQuery,
  useSoftDeletePolicyConfigMutation,
  useUpdatePolicyConfigMutation
} from '../../hooks/use-admin-configs'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { PolicyConfigDto } from '../../types'
import {
  buildEditorHeaderActions,
  buildEditorMetadata,
  EditorLoadGate,
  EditorStatusBadgeRow
} from '../shared/editor-command-helpers'
import { EditorCommandSidebar, EditorLifecycleDialogs } from '../shared/editor-dialogs'
import { EditorLocalDraftBanner, runEditorSubmit } from '../shared/editor-unsaved-dialog'
import type { PolicyFormValues } from './configs-ui.types'
import { PolicyEditorFields } from './policy-editor-fields'
import { buildPolicyPayload, mapPolicyToFormValues } from './policy-editor-helpers'

function PolicyEditorForm({ policyId, policy }: { policyId?: string; policy?: PolicyConfigDto }) {
  const router = useRouter()
  const isCreate = !policyId
  const createMutation = useCreatePolicyConfigMutation()
  const updateMutation = useUpdatePolicyConfigMutation()
  const freezeMutation = useFreezePolicyConfigMutation()
  const deleteMutation = useSoftDeletePolicyConfigMutation()
  const isFrozen = Boolean(policy?.isFrozen)

  const initialValues = React.useMemo(() => mapPolicyToFormValues(policy), [policy])
  const [values, setValues] = React.useState<PolicyFormValues>(initialValues)
  const [isDirty, setIsDirty] = React.useState(false)
  const [freezeOpen, setFreezeOpen] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<PolicyFormValues>({
    scope: 'admin-policy',
    entityId: policyId ?? 'new',
    isDirty,
    isFrozen
  })
  const isPending = createMutation.isPending || updateMutation.isPending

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

  const savePolicy = async (asDraft = false) => {
    const nextValues = asDraft ? { ...values, isActive: false } : values
    const payload = buildPolicyPayload(nextValues)
    const schema = isCreate ? createPolicyConfigSchema : updatePolicyConfigSchema
    const invalid = validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali isian yang ditandai sebelum menyimpan.',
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
          const created = await createMutation.mutateAsync(createPolicyConfigSchema.parse(payload))
          return {
            redirectHref: `/dashboard/admin/configs/policies/${created.id}`,
            toastTitle: 'Policy dibuat',
            toastMessage: `${created.version} berhasil disimpan.`
          }
        }
        if (!policyId) throw new Error('ID policy tidak tersedia')
        await updateMutation.mutateAsync({
          policyId,
          input: updatePolicyConfigSchema.parse(payload)
        })
        setValues(nextValues)
        return {
          toastTitle: 'Policy diperbarui',
          toastMessage: `${payload.version} berhasil diperbarui.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/configs?tab=policies"
        backLabel="Kembali ke Policy"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/configs?tab=policies')}
        title={isCreate ? 'Buat Policy Hint Ceiling' : `Policy ${policy?.version ?? ''}`}
        statusBadge={
          <EditorStatusBadgeRow
            isCreate={isCreate}
            isActive={values.isActive}
            isFrozen={isFrozen}
          />
        }
        description="Atur parameter deterministik pemetaan bukti ke ceiling HC0-HC3."
        moreActions={buildEditorHeaderActions({
          entityId: policy?.id,
          isCreate,
          isFrozen,
          extraItems: [
            {
              id: 'open-simulator',
              label: 'Buka Simulator Policy',
              icon: <SlidersHorizontalIcon aria-hidden="true" />,
              href: '/dashboard/admin/configs?tab=simulator'
            }
          ],
          onArchive: () => setArchiveOpen(true)
        })}
        metadata={buildEditorMetadata(policy)}
      />

      <EditorLocalDraftBanner
        visible={draftGuard.hasLocalDraft && !isFrozen && !isDirty}
        onRestore={handleRestoreDraft}
        onDelete={draftGuard.clearLocalDraft}
      />

      {isFrozen ? (
        <Alert variant="info">
          <LockSimpleIcon aria-hidden="true" />
          <AlertTitle>Policy Telah Dibekukan</AlertTitle>
          <AlertDescription>
            Policy ini dalam mode baca saja untuk menjaga integritas eksperimen.
          </AlertDescription>
        </Alert>
      ) : null}

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          if (!isFrozen) void savePolicy(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isFrozen={isFrozen}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Policy"
              backHref="/dashboard/admin/configs?tab=policies"
              isActive={values.isActive}
              onToggleActive={() => {
                setValues((p) => ({ ...p, isActive: !p.isActive }))
                setIsDirty(true)
              }}
              onFreeze={() => setFreezeOpen(true)}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
              preview={{
                title: 'SIMULATOR',
                buttonLabel: 'Uji di Simulator Policy',
                onOpen: () => router.push('/dashboard/admin/configs?tab=simulator')
              }}
            />
          }
        >
          {submitError ? (
            <Alert variant="destructive">
              <AlertDescription>{submitError}</AlertDescription>
            </Alert>
          ) : null}
          <PolicyEditorFields
            values={values}
            isFrozen={isFrozen}
            fieldErrors={fieldErrors}
            onChange={(k, v) => {
              setValues((p) => ({ ...p, [k]: v }))
              setIsDirty(true)
            }}
          />
        </WorkspaceSplitBody>
      </Form>

      <EditorLifecycleDialogs
        entityLabel={policy?.version ?? 'Policy'}
        freezeOpen={freezeOpen}
        onFreezeOpenChange={setFreezeOpen}
        freezeDescription="Setelah dibekukan, aturan dan batas ceiling pada versi policy ini tidak dapat diubah lagi."
        isFreezePending={freezeMutation.isPending}
        onConfirmFreeze={async ({ reason }) => {
          if (!policyId) return
          await freezeMutation.mutateAsync({ policyId, input: { reason: reason || undefined } })
          notify.success('Policy dibekukan', 'Aturan policy kini terkunci permanen.')
        }}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Policy yang belum dibekukan akan dipindahkan ke Arsip Trash."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!policyId) return
          await deleteMutation.mutateAsync({ policyId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Policy diarsipkan', 'Policy dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/configs?tab=policies')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: (open) => {
            if (!open) draftGuard.closeConfirm()
          },
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void savePolicy(true)
        }}
      />
    </>
  )
}

export function PolicyEditorView({ policyId }: { policyId?: string }) {
  const isCreate = !policyId
  const detailQuery = usePolicyConfigDetailQuery(policyId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat policy"
    >
      <PolicyEditorForm
        key={`${detailQuery.data?.id ?? 'new'}-${detailQuery.data?.isFrozen ?? false}`}
        policyId={policyId}
        policy={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
