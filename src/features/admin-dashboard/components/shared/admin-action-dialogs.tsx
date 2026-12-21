'use client'

import * as React from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/ui/spinner'
import { Textarea } from '@/components/ui/textarea'
import { normalizeApiError } from '@/shared/api-error'

export interface ReasonConfirmDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  confirmLabel: string
  confirmVariant?: 'default' | 'destructive'
  reasonLabel?: string
  reasonPlaceholder?: string
  requireReason?: boolean
  minReasonLength?: number
  showRetentionDays?: boolean
  defaultRetentionDays?: number
  isPending?: boolean
  onConfirm: (payload: { reason: string; retentionDays?: number }) => Promise<void>
}

function ReasonConfirmDialogBody({
  onOpenChange,
  confirmLabel,
  confirmVariant = 'destructive',
  reasonLabel = 'Alasan Tindakan',
  reasonPlaceholder = 'Tuliskan alasan operasional atau audit (minimal 3 karakter)…',
  requireReason = true,
  minReasonLength = 3,
  showRetentionDays = false,
  defaultRetentionDays = 30,
  isPending = false,
  onConfirm
}: Omit<ReasonConfirmDialogProps, 'open' | 'title' | 'description'>) {
  const [reason, setReason] = React.useState('')
  const [retentionDays, setRetentionDays] = React.useState(String(defaultRetentionDays))
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)
  const [reasonError, setReasonError] = React.useState<string | null>(null)

  const handleConfirm = async () => {
    const trimmedReason = reason.trim()
    if (requireReason && trimmedReason.length < minReasonLength) {
      setReasonError(`Alasan wajib diisi minimal ${minReasonLength} karakter.`)
      return
    }
    setReasonError(null)
    setErrorMessage(null)

    const parsedDays = Number(retentionDays)
    const validDays =
      showRetentionDays && Number.isInteger(parsedDays) && parsedDays >= 1 ? parsedDays : undefined

    try {
      await onConfirm({
        reason: trimmedReason,
        retentionDays: validDays
      })
      onOpenChange(false)
    } catch (error) {
      setErrorMessage(normalizeApiError(error).message)
    }
  }

  return (
    <>
      <FieldGroup>
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <Field data-invalid={Boolean(reasonError) || undefined}>
          <FieldLabel htmlFor="admin-action-reason">
            {reasonLabel}
            {requireReason ? ' (Wajib)' : ' (Opsional)'}
          </FieldLabel>
          <Textarea
            id="admin-action-reason"
            name="reason"
            autoComplete="off"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={reasonPlaceholder}
            rows={3}
            aria-invalid={Boolean(reasonError)}
          />
          {reasonError ? <FieldError>{reasonError}</FieldError> : null}
        </Field>

        {showRetentionDays ? (
          <Field>
            <FieldLabel htmlFor="admin-retention-days">Masa Retensi Arsip (Hari)</FieldLabel>
            <Input
              id="admin-retention-days"
              name="retentionDays"
              type="number"
              inputMode="numeric"
              autoComplete="off"
              placeholder="Contoh: 30…"
              min={1}
              max={365}
              value={retentionDays}
              onChange={(event) => setRetentionDays(event.target.value)}
            />
          </Field>
        ) : null}
      </FieldGroup>

      <AlertDialogFooter>
        <AlertDialogCancel disabled={isPending}>Batal</AlertDialogCancel>
        <Button
          type="button"
          variant={confirmVariant}
          disabled={isPending}
          onClick={() => void handleConfirm()}
        >
          {isPending ? <Spinner data-icon="inline-start" /> : null}
          {confirmLabel}
        </Button>
      </AlertDialogFooter>
    </>
  )
}

export function ReasonConfirmDialog(props: ReasonConfirmDialogProps) {
  return (
    <AlertDialog open={props.open} onOpenChange={props.onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{props.title}</AlertDialogTitle>
          <AlertDialogDescription>{props.description}</AlertDialogDescription>
        </AlertDialogHeader>
        {props.open ? (
          <ReasonConfirmDialogBody
            key={`${props.title}-${props.defaultRetentionDays ?? 30}`}
            {...props}
          />
        ) : null}
      </AlertDialogContent>
    </AlertDialog>
  )
}
