'use client'

import * as React from 'react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { notify } from '@/components/ui/toast'
import { normalizeApiError } from '@/shared/api-error'
import { reviewAccessLogSchema } from '@/shared/session-monitor'
import type { ReviewAccessLogInput, SessionAccessEventType, SessionAccessLogDto } from '../types'

export const ACCESS_EVENT_LABELS: Record<SessionAccessEventType, string> = {
  login_success: 'Login Berhasil',
  login_failed_otp: 'Gagal OTP',
  login_failed_pin: 'Gagal PIN',
  login_blocked_active_session: 'Diblokir Sesi Aktif',
  login_blocked_condition: 'Diblokir Kondisi Lab',
  login_blocked_locked: 'Diblokir PIN Terkunci',
  session_accessed: 'Akses Sesi',
  session_revoked_by_staff: 'Sesi Dicabut Staf',
  session_expired: 'Sesi Kedaluwarsa',
  logout: 'Keluar'
}

export interface AccessLogReviewDialogProps {
  target: SessionAccessLogDto | null
  onClose: () => void
  onSubmitReview: (logId: string, input: ReviewAccessLogInput) => Promise<unknown>
  isPending: boolean
}

function AccessLogReviewBody({
  target,
  onClose,
  onSubmitReview,
  isPending
}: {
  target: SessionAccessLogDto
  onClose: () => void
  onSubmitReview: (logId: string, input: ReviewAccessLogInput) => Promise<unknown>
  isPending: boolean
}) {
  const [notes, setNotes] = React.useState('')
  const [notesError, setNotesError] = React.useState<string | null>(null)

  const handleConfirm = async () => {
    const normalizedNotes = notes.trim() ? notes.trim() : undefined
    const parsed = reviewAccessLogSchema.safeParse({ notes: normalizedNotes })
    if (!parsed.success) {
      setNotesError(parsed.error.issues[0]?.message ?? 'Catatan minimal 3 karakter jika diisi')
      return
    }
    setNotesError(null)
    try {
      await onSubmitReview(target.id, parsed.data)
      notify.success('Log akses ditandai', 'Status peninjauan log akses berhasil disimpan.')
      onClose()
    } catch (error) {
      notify.error('Gagal menandai log', normalizeApiError(error).message)
    }
  }

  return (
    <>
      <Field orientation="vertical" data-invalid={Boolean(notesError) || undefined}>
        <FieldLabel htmlFor="access-log-notes">Catatan Tinjauan (Opsional)</FieldLabel>
        <Textarea
          id="access-log-notes"
          name="notes"
          autoComplete="off"
          placeholder="Contoh: Peserta salah ketik OTP, sudah dibantu masuk ulang…"
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          disabled={isPending}
          aria-invalid={Boolean(notesError) || undefined}
        />
        {notesError ? <FieldError errors={[notesError]} /> : null}
      </Field>

      <DialogFooter>
        <Button type="button" variant="outline" disabled={isPending} onClick={onClose}>
          Batal
        </Button>
        <Button type="button" disabled={isPending} onClick={() => void handleConfirm()}>
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          <span>Simpan Tinjauan</span>
        </Button>
      </DialogFooter>
    </>
  )
}

export function AccessLogReviewDialog({
  target,
  onClose,
  onSubmitReview,
  isPending
}: AccessLogReviewDialogProps) {
  return (
    <Dialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onClose()
        }
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tandai Log Sudah Ditinjau</DialogTitle>
          <DialogDescription>
            Tambahkan catatan singkat hasil pemeriksaan bila diperlukan.
          </DialogDescription>
        </DialogHeader>

        {target ? (
          <AccessLogReviewBody
            key={target.id}
            target={target}
            onClose={onClose}
            onSubmitReview={onSubmitReview}
            isPending={isPending}
          />
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
