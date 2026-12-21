import * as React from 'react'
import type { Story } from '@ladle/react'
import {
  StaffChangePasswordDialog,
  StaffWorkspaceShell,
  WorkspaceCommandPanel,
  WorkspacePageContainer,
  WorkspacePageHeader,
  WorkspaceSplitBody
} from '@/components/layout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { LabSessionFormSheet } from '@/features/moderator-ops/components/lab-session-form-sheet'
import type { AuthUserDto } from '@/shared/auth'

export default {
  title: 'Layout / Staff dan Admin Shell'
}

const adminUser: AuthUserDto = {
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Dr. Raka Pratama',
  email: 'raka.pratama@ceiltutor.ac.id',
  role: 'admin',
  nim: null
}

const moderatorUser: AuthUserDto = {
  id: '00000000-0000-4000-8000-000000000002',
  name: 'Nadia Kusuma',
  email: 'nadia.kusuma@ceiltutor.ac.id',
  role: 'moderator',
  nim: null
}

export const AdminShellPreview: Story = () => (
  <div className="relative h-[640px] overflow-hidden rounded-xl border border-border">
    <StaffWorkspaceShell
      user={adminUser}
      onLogout={() => {}}
      onChangePassword={async () => ({ revokedSessionsCount: 0 })}
    >
      <WorkspacePageContainer>
        <WorkspacePageHeader
          title="Ringkasan Kesiapan Eksperimen"
          description="Pantau kesiapan database, status pembekuan protokol, dan reliabilitas inter-rater."
          badge={
            <Badge variant="status" dot="success">
              Layanan Siap
            </Badge>
          }
          actions={<Button type="button">Buka Sesi Lab</Button>}
        />
        <div className="rounded-xl bg-surface p-4 text-sm text-muted-foreground">
          Area konten utama admin dengan pemisahan permukaan matte netral dan tanpa kotak berlebih.
        </div>
      </WorkspacePageContainer>
    </StaffWorkspaceShell>
  </div>
)

export const ModeratorBlindedShellPreview: Story = () => (
  <div className="relative h-[640px] overflow-hidden rounded-xl border border-border">
    <StaffWorkspaceShell
      user={moderatorUser}
      onLogout={() => {}}
      onChangePassword={async () => ({ revokedSessionsCount: 0 })}
    >
      <WorkspacePageContainer>
        <WorkspacePageHeader
          title="Sesi Lab dan OTP Aktif"
          description="Kelola status gerbang praktikum dan tampilkan OTP ruang lab secara real-time."
          badge={
            <Badge variant="status" dot="success">
              Gerbang Terbuka
            </Badge>
          }
        />
        <div className="rounded-xl bg-surface p-4 text-sm text-muted-foreground">
          Navigasi moderator hanya menampilkan Operasional Lab dan Blind Rating tanpa menu admin.
        </div>
      </WorkspacePageContainer>
    </StaffWorkspaceShell>
  </div>
)

export const ChangePasswordDialogPreview: Story = () => {
  const [open, setOpen] = React.useState(true)

  return (
    <div className="flex flex-col items-start gap-3">
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>
        Buka Dialog Ubah Kata Sandi
      </Button>
      <StaffChangePasswordDialog
        open={open}
        onOpenChange={setOpen}
        onSubmitPassword={async () => ({ revokedSessionsCount: 1 })}
      />
    </div>
  )
}

export const LabSessionFormSheetPreview: Story = () => {
  const [open, setOpen] = React.useState(true)

  return (
    <div className="flex flex-col items-start gap-3">
      <Button type="button" onClick={() => setOpen(true)}>
        Buat Sesi Lab
      </Button>
      <LabSessionFormSheet
        open={open}
        onOpenChange={setOpen}
        editingSession={null}
        onCreate={async () => {}}
        onUpdate={async () => {}}
      />
    </div>
  )
}

export const EditorHeaderAndCommandPanelPreview: Story = () => {
  const [isDirty, setIsDirty] = React.useState(true)

  return (
    <WorkspacePageContainer>
      <WorkspacePageHeader
        backHref="/dashboard/admin/problems"
        backLabel="Kembali ke Paket Soal"
        title="Paket Soal GO_SLICE_OOB_01"
        statusBadge={<Badge variant="outline">Draf</Badge>}
        description="Contoh header halaman create/update beserta menu dokumen dan right command panel."
        moreActions={[
          { id: 'copy-id', label: 'Salin ID Dokumen', onSelect: () => {} },
          { id: 'archive', label: 'Arsipkan ke Trash', variant: 'destructive', onSelect: () => {} }
        ]}
        metadata={[
          { id: 'u', label: 'Diperbarui', value: '20 Des 2026, 21.40' },
          { id: 'id', label: 'ID Dokumen', value: 'go-slice-oob-01', mono: true }
        ]}
      />
      <WorkspaceSplitBody
        sidebar={
          <WorkspaceCommandPanel
            primaryLabel="Simpan Perubahan"
            primaryType="button"
            onPrimaryClick={() => setIsDirty(false)}
            secondaryLabel="Buang Perubahan"
            secondaryDisabled={!isDirty}
            onSecondaryClick={() => setIsDirty(false)}
            moreActions={[
              {
                id: 'g1',
                items: [{ id: 'freeze', label: 'Bekukan Permanen', onSelect: () => {} }]
              },
              {
                id: 'g2',
                items: [
                  {
                    id: 'archive',
                    label: 'Arsipkan ke Trash',
                    variant: 'destructive',
                    onSelect: () => {}
                  }
                ]
              }
            ]}
            preview={{
              buttonLabel: 'Pratinjau Tampilan Mahasiswa',
              onOpen: () => {}
            }}
          />
        }
      >
        <div className="rounded-xl bg-surface p-6 text-sm text-muted-foreground">
          Area formulir utama berada di kolom kiri sementara aksi entri dan pratinjau menempel di
          panel kanan.
        </div>
      </WorkspaceSplitBody>
    </WorkspacePageContainer>
  )
}
