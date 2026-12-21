'use client'

import * as React from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Pre } from '@/components/ui/pre'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import { notify } from '@/components/ui/toast'
import { formatDateTimeId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import {
  useTrashArchiveDetailQuery,
  useUpdateTrashRetentionMutation
} from '../../hooks/use-admin-governance'
import { TrashStatusBadge } from '../shared/admin-badges'

function TrashDetailBody({ archiveId }: { archiveId: string }) {
  const detailQuery = useTrashArchiveDetailQuery(archiveId)
  const updateRetentionMutation = useUpdateTrashRetentionMutation()
  const [retentionDays, setRetentionDays] = React.useState('30')
  const [reason, setReason] = React.useState('')
  const [errorText, setErrorText] = React.useState<string | null>(null)

  const detail = detailQuery.data

  const handleUpdateRetention = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsedDays = retentionDays.trim() ? Number(retentionDays) : null
    if (
      parsedDays !== null &&
      (!Number.isInteger(parsedDays) || parsedDays < 1 || parsedDays > 3650)
    ) {
      setErrorText('Masa retensi harus bilangan bulat antara 1 dan 3650 hari.')
      return
    }
    setErrorText(null)
    try {
      await updateRetentionMutation.mutateAsync({
        archiveId,
        input: {
          retentionDays: parsedDays,
          reason: reason.trim() || undefined
        }
      })
      notify.success('Retensi diperbarui', 'Tanggal kedaluwarsa arsip berhasil disesuaikan.')
    } catch (error) {
      setErrorText(normalizeApiError(error).message)
    }
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-6">
      {detailQuery.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : detailQuery.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{normalizeApiError(detailQuery.error).message}</AlertDescription>
        </Alert>
      ) : detail ? (
        <>
          <div className="flex flex-col gap-2 rounded-xl bg-surface p-3.5">
            <div className="flex items-center justify-between gap-2">
              <Badge variant="outline" className="font-mono" translate="no">
                {detail.entityType}
              </Badge>
              <TrashStatusBadge status={detail.status} />
            </div>
            <p className="type-code text-muted-foreground">Record ID: {detail.recordId}</p>
            <p className="type-meta text-muted-foreground">
              Diarsipkan: {formatDateTimeId(detail.deletedAt)} | Kedaluwarsa:{' '}
              {detail.expiresAt ? formatDateTimeId(detail.expiresAt) : 'Tanpa kedaluwarsa'}
            </p>
            {detail.deleteReason ? (
              <p className="type-body-sm text-foreground">Alasan: {detail.deleteReason}</p>
            ) : null}
          </div>

          {detail.status === 'deleted' ? (
            <Form
              onSubmit={(e) => void handleUpdateRetention(e)}
              className="gap-3 rounded-xl bg-surface p-3.5"
            >
              <span className="type-label text-foreground">Perbarui Retensi Arsip</span>
              {errorText ? <FieldError>{errorText}</FieldError> : null}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="trash-ret-days">Hari dari Sekarang</FieldLabel>
                  <Input
                    id="trash-ret-days"
                    name="retentionDays"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={1}
                    max={3650}
                    placeholder="Kosongkan untuk tanpa batas…"
                    value={retentionDays}
                    onChange={(e) => setRetentionDays(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="trash-ret-reason">Catatan</FieldLabel>
                  <Input
                    id="trash-ret-reason"
                    name="reason"
                    autoComplete="off"
                    placeholder="Contoh: Menunggu verifikasi arsip…"
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </Field>
              </div>
              <Button
                type="submit"
                variant="outline"
                size="sm"
                disabled={updateRetentionMutation.isPending}
              >
                {updateRetentionMutation.isPending ? <Spinner data-icon="inline-start" /> : null}
                Simpan Retensi
              </Button>
            </Form>
          ) : null}

          <Pre
            title="Snapshot Data"
            language="json"
            size="sm"
            wrap
            wrapToggle
            contentClassName="max-h-72"
          >
            {JSON.stringify(detail.snapshot, null, 2)}
          </Pre>
        </>
      ) : null}
    </div>
  )
}

export function TrashDetailSheet({
  archiveId,
  open,
  onOpenChange
}: {
  archiveId: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader>
          <SheetTitle>Snapshot Arsip Trash</SheetTitle>
          <SheetDescription>
            Inspeksi state lengkap rekaman dan kelola masa retensi sebelum pembersihan permanen.
          </SheetDescription>
        </SheetHeader>
        {open && archiveId ? <TrashDetailBody key={archiveId} archiveId={archiveId} /> : null}
      </SheetContent>
    </Sheet>
  )
}
