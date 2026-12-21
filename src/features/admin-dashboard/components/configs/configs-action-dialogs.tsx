'use client'

import { notify } from '@/components/ui/toast'
import {
  useFreezePolicyConfigMutation,
  useSoftDeleteConfigBindingMutation,
  useSoftDeletePolicyConfigMutation
} from '../../hooks/use-admin-configs'
import type { ConfigBindingDto, PolicyConfigDto } from '../../types'
import { ReasonConfirmDialog } from '../shared/admin-action-dialogs'

export function ConfigsActionDialogs({
  freezeTarget,
  setFreezeTarget,
  deletePolicyTarget,
  setDeletePolicyTarget,
  deleteBindingTarget,
  setDeleteBindingTarget
}: {
  freezeTarget: PolicyConfigDto | null
  setFreezeTarget: (item: PolicyConfigDto | null) => void
  deletePolicyTarget: PolicyConfigDto | null
  setDeletePolicyTarget: (item: PolicyConfigDto | null) => void
  deleteBindingTarget: ConfigBindingDto | null
  setDeleteBindingTarget: (item: ConfigBindingDto | null) => void
}) {
  const freezeMutation = useFreezePolicyConfigMutation()
  const deletePolicyMutation = useSoftDeletePolicyConfigMutation()
  const deleteBindingMutation = useSoftDeleteConfigBindingMutation()

  return (
    <>
      <ReasonConfirmDialog
        open={freezeTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setFreezeTarget(null)
          }
        }}
        title={freezeTarget ? `Bekukan Policy ${freezeTarget.version}?` : 'Bekukan Policy'}
        description="Setelah dibekukan, aturan policy tidak dapat diedit atau diarsipkan lagi."
        confirmLabel="Bekukan Policy"
        confirmVariant="default"
        requireReason={false}
        isPending={freezeMutation.isPending}
        onConfirm={async ({ reason }) => {
          if (!freezeTarget) {
            return
          }
          await freezeMutation.mutateAsync({
            policyId: freezeTarget.id,
            input: { reason: reason || undefined }
          })
          notify.success('Policy dibekukan', `${freezeTarget.version} kini terkunci permanen.`)
        }}
      />

      <ReasonConfirmDialog
        open={deletePolicyTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeletePolicyTarget(null)
          }
        }}
        title={deletePolicyTarget ? `Arsipkan Policy ${deletePolicyTarget.version}?` : 'Arsipkan'}
        description="Policy yang belum dibekukan akan dipindahkan ke Arsip Trash."
        confirmLabel="Arsipkan"
        showRetentionDays
        isPending={deletePolicyMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deletePolicyTarget) {
            return
          }
          await deletePolicyMutation.mutateAsync({
            policyId: deletePolicyTarget.id,
            input: { reason, retentionDays }
          })
          notify.success('Policy diarsipkan', `${deletePolicyTarget.version} masuk ke Arsip Trash.`)
        }}
      />

      <ReasonConfirmDialog
        open={deleteBindingTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteBindingTarget(null)
          }
        }}
        title={deleteBindingTarget ? `Arsipkan Binding ${deleteBindingTarget.name}?` : 'Arsipkan'}
        description="Binding akan dipindahkan ke Arsip Trash dan berhenti memengaruhi resolusi konfigurasi."
        confirmLabel="Arsipkan"
        showRetentionDays
        isPending={deleteBindingMutation.isPending}
        onConfirm={async ({ reason, retentionDays }) => {
          if (!deleteBindingTarget) {
            return
          }
          await deleteBindingMutation.mutateAsync({
            bindingId: deleteBindingTarget.id,
            input: { reason, retentionDays }
          })
          notify.success('Binding diarsipkan', `${deleteBindingTarget.name} masuk ke Arsip Trash.`)
        }}
      />
    </>
  )
}
