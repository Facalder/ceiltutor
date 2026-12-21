'use client'

import * as React from 'react'
import { useRouter } from 'next/navigation'
import { SlidersHorizontalIcon } from '@phosphor-icons/react'
import { WorkspacePageHeader, WorkspaceSplitBody } from '@/components/layout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Form, validateZodSchema } from '@/components/ui/form'
import { notify } from '@/components/ui/toast'
import { createConfigBindingSchema, updateConfigBindingSchema } from '@/shared/configs'
import {
  useConfigBindingDetailQuery,
  useCreateConfigBindingMutation,
  usePolicyConfigsQuery,
  useSoftDeleteConfigBindingMutation,
  useUpdateConfigBindingMutation
} from '../../hooks/use-admin-configs'
import { useConsentProtocolsQuery, useTamInstrumentsQuery } from '../../hooks/use-admin-instruments'
import { useLlmConfigsQuery, usePromptConfigsQuery } from '../../hooks/use-admin-prompts-llm'
import { useEditorDraftGuard } from '../../hooks/use-editor-draft-guard'
import type { ConfigBindingDto } from '../../types'
import {
  buildEditorHeaderActions,
  buildEditorMetadata,
  EditorLoadGate,
  EditorStatusBadgeRow
} from '../shared/editor-command-helpers'
import { EditorCommandSidebar, EditorLifecycleDialogs } from '../shared/editor-dialogs'
import { EditorLocalDraftBanner, runEditorSubmit } from '../shared/editor-unsaved-dialog'
import { BindingArtifactFields } from './binding-artifact-fields'
import { BindingScopeFields } from './binding-editor-fields'
import {
  buildBindingOptions,
  buildBindingSubmitPayload,
  mapBindingToValues
} from './binding-editor-helpers'
import type { BindingFormValues } from './configs-ui.types'

function BindingEditorForm({
  bindingId,
  binding
}: {
  bindingId?: string
  binding?: ConfigBindingDto
}) {
  const router = useRouter()
  const isCreate = !bindingId
  const createMutation = useCreateConfigBindingMutation()
  const updateMutation = useUpdateConfigBindingMutation()
  const deleteMutation = useSoftDeleteConfigBindingMutation()

  const policies = usePolicyConfigsQuery({ page: 1, limit: 50 }).data?.items
  const prompts = usePromptConfigsQuery({ page: 1, limit: 50 }).data?.items
  const llms = useLlmConfigsQuery({ page: 1, limit: 50 }).data?.items
  const tams = useTamInstrumentsQuery({ page: 1, limit: 50 }).data?.items
  const consents = useConsentProtocolsQuery({ page: 1, limit: 50 }).data?.items

  const policyItems = React.useMemo(
    () => buildBindingOptions(policies, (p) => `${p.version} - ${p.name}`),
    [policies]
  )
  const promptItems = React.useMemo(() => buildBindingOptions(prompts, (p) => p.version), [prompts])
  const llmItems = React.useMemo(
    () => buildBindingOptions(llms, (l) => `${l.name} (${l.version})`),
    [llms]
  )
  const tamItems = React.useMemo(
    () => buildBindingOptions(tams, (t) => `${t.version} - ${t.title}`),
    [tams]
  )
  const consentItems = React.useMemo(
    () => buildBindingOptions(consents, (c) => `${c.version} - ${c.title}`),
    [consents]
  )

  const initialValues = React.useMemo(() => mapBindingToValues(binding), [binding])
  const [values, setValues] = React.useState<BindingFormValues>(initialValues)
  const [isDirty, setIsDirty] = React.useState(false)
  const [archiveOpen, setArchiveOpen] = React.useState(false)
  const [fieldErrors, setFieldErrors] = React.useState<Record<string, string>>({})
  const [submitError, setSubmitError] = React.useState<string | null>(null)

  const draftGuard = useEditorDraftGuard<BindingFormValues>({
    scope: 'admin-binding',
    entityId: bindingId ?? 'new',
    isDirty
  })
  const isPending = createMutation.isPending || updateMutation.isPending

  const handleFieldChange = <K extends keyof BindingFormValues>(
    key: K,
    value: BindingFormValues[K]
  ) => {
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

  const saveBinding = async (asDraft = false) => {
    const nextValues = asDraft ? { ...values, isActive: false } : values
    const { invalidOverrides, payload } = buildBindingSubmitPayload(nextValues)
    const schema = isCreate ? createConfigBindingSchema : updateConfigBindingSchema
    const invalid = invalidOverrides
      ? { fields: { extraOverrides: 'JSON extraOverrides tidak valid.' } }
      : validateZodSchema(schema, payload)

    await runEditorSubmit({
      asDraft,
      invalidFields: invalid ? invalid.fields : null,
      validationErrorMessage: 'Periksa kembali isian binding sebelum menyimpan.',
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
          const created = await createMutation.mutateAsync(createConfigBindingSchema.parse(payload))
          return {
            redirectHref: `/dashboard/admin/configs/bindings/${created.id}`,
            toastTitle: 'Binding dibuat',
            toastMessage: `${created.name} berhasil ditambahkan.`
          }
        }
        if (!bindingId) throw new Error('ID binding tidak tersedia')
        await updateMutation.mutateAsync({
          bindingId,
          input: updateConfigBindingSchema.parse(payload)
        })
        setValues(nextValues)
        return {
          toastTitle: 'Binding diperbarui',
          toastMessage: `${payload.name} berhasil disimpan.`
        }
      }
    })
  }

  return (
    <>
      <WorkspacePageHeader
        backHref="/dashboard/admin/configs?tab=bindings"
        backLabel="Kembali ke Binding"
        onBackClick={(e) => draftGuard.requestLeave(e, '/dashboard/admin/configs?tab=bindings')}
        title={isCreate ? 'Buat Config Binding Baru' : `Binding ${binding?.name ?? ''}`}
        statusBadge={<EditorStatusBadgeRow isCreate={isCreate} isActive={values.isActive} />}
        description="Bind kombinasi policy, prompt, LLM, consent, dan instrumen TAM pada cakupan eksperimen tertentu."
        moreActions={buildEditorHeaderActions({
          entityId: binding?.id,
          isCreate,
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
        metadata={buildEditorMetadata(binding)}
      />

      <EditorLocalDraftBanner
        visible={draftGuard.hasLocalDraft && !isDirty}
        onRestore={() => {
          if (!draftGuard.localDraft) return
          setValues(draftGuard.localDraft)
          draftGuard.dismissLocalDraft()
          setIsDirty(true)
        }}
        onDelete={draftGuard.clearLocalDraft}
      />

      <Form
        onSubmit={(e) => {
          e.preventDefault()
          void saveBinding(false)
        }}
      >
        <WorkspaceSplitBody
          sidebar={
            <EditorCommandSidebar
              isCreate={isCreate}
              isDirty={isDirty}
              isPending={isPending}
              createLabel="Simpan Binding"
              backHref="/dashboard/admin/configs?tab=bindings"
              isActive={values.isActive}
              onToggleActive={() => {
                setValues((p) => ({ ...p, isActive: !p.isActive }))
                setIsDirty(true)
              }}
              onArchive={() => setArchiveOpen(true)}
              onDiscard={draftGuard.requestDiscard}
              preview={{
                title: 'SIMULATOR',
                buttonLabel: 'Uji Resolusi Konfigurasi',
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
          <BindingScopeFields
            values={values}
            fieldErrors={fieldErrors}
            onChange={handleFieldChange}
          />
          <BindingArtifactFields
            values={values}
            policyItems={policyItems}
            promptItems={promptItems}
            llmItems={llmItems}
            tamItems={tamItems}
            consentItems={consentItems}
            fieldErrors={fieldErrors}
            onChange={handleFieldChange}
          />
        </WorkspaceSplitBody>
      </Form>

      <EditorLifecycleDialogs
        entityLabel={binding?.name ?? 'Config Binding'}
        archiveOpen={archiveOpen}
        onArchiveOpenChange={setArchiveOpen}
        archiveDescription="Binding akan dipindahkan ke Arsip Trash dan berhenti memengaruhi resolusi konfigurasi."
        isArchivePending={deleteMutation.isPending}
        onConfirmArchive={async ({ reason, retentionDays }) => {
          if (!bindingId) return
          await deleteMutation.mutateAsync({ bindingId, input: { reason, retentionDays } })
          draftGuard.clearLocalDraft()
          setIsDirty(false)
          notify.success('Binding diarsipkan', 'Binding dipindahkan ke Arsip Trash.')
          router.push('/dashboard/admin/configs?tab=bindings')
        }}
        unsaved={{
          open: draftGuard.confirmOpen,
          onOpenChange: (open) => {
            if (!open) draftGuard.closeConfirm()
          },
          isCreate,
          isSavingDraft: isPending,
          onDiscard: handleConfirmDiscard,
          onSaveDraft: () => void saveBinding(true)
        }}
      />
    </>
  )
}

export function BindingEditorView({ bindingId }: { bindingId?: string }) {
  const isCreate = !bindingId
  const detailQuery = useConfigBindingDetailQuery(bindingId ?? '')
  return (
    <EditorLoadGate
      isCreate={isCreate}
      isPending={detailQuery.isPending}
      isError={detailQuery.isError}
      error={detailQuery.error}
      errorTitle="Gagal memuat binding"
    >
      <BindingEditorForm
        key={detailQuery.data?.id ?? 'new'}
        bindingId={bindingId}
        binding={detailQuery.data}
      />
    </EditorLoadGate>
  )
}
