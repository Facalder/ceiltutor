'use client'

import * as React from 'react'
import { ArrowsClockwiseIcon, CheckCircleIcon, CopyIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Spinner } from '@/components/ui/spinner'
import { notify } from '@/components/ui/toast'
import { formatCountdownSeconds, formatDateTimeId } from '@/lib/format-id'
import { normalizeApiError } from '@/shared/api-error'
import type { LabSessionOtpGeneratedDto } from '../types'

export interface LabOtpProjectorDialogProps {
  otpData: LabSessionOtpGeneratedDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onRotateOtp: (labSessionId: string) => Promise<LabSessionOtpGeneratedDto>
  isRotating?: boolean
}

function computeRemainingSeconds(expiresAtIso: string | undefined, nowMs: number): number {
  if (!expiresAtIso) {
    return 0
  }
  const diffMs = new Date(expiresAtIso).getTime() - nowMs
  return Math.max(0, Math.floor(diffMs / 1000))
}

export function LabOtpProjectorDialog({
  otpData,
  open,
  onOpenChange,
  onRotateOtp,
  isRotating = false
}: LabOtpProjectorDialogProps) {
  const [nowMs, setNowMs] = React.useState(() => Date.now())
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    if (!open || !otpData?.otpExpiresAt) {
      return
    }
    const interval = window.setInterval(() => {
      setNowMs(Date.now())
    }, 1000)
    return () => window.clearInterval(interval)
  }, [open, otpData?.otpExpiresAt])

  if (!otpData) {
    return null
  }

  const remainingSeconds = computeRemainingSeconds(otpData.otpExpiresAt, nowMs)
  const isExpired = remainingSeconds <= 0

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(otpData.otp)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      notify.error('Gagal menyalin OTP', 'Salin kode OTP secara manual dari layar.')
    }
  }

  const handleRotate = async () => {
    try {
      await onRotateOtp(otpData.labSessionId)
      notify.success('OTP baru dibuat', 'Bagikan kode OTP terbaru kepada peserta di ruang lab.')
    } catch (error) {
      notify.error('Gagal memutar OTP', normalizeApiError(error).message)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>OTP Gerbang Sesi {otpData.code}</DialogTitle>
          <DialogDescription>
            Tampilkan atau bagikan kode OTP ini kepada mahasiswa di ruang praktikum.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4 rounded-xl border border-border bg-surface px-4 py-6 text-center">
          <div className="flex items-center gap-2">
            <Badge
              variant={isExpired ? 'destructive' : 'status'}
              dot={isExpired ? 'destructive' : 'success'}
            >
              {isExpired ? 'OTP Kedaluwarsa' : 'OTP Aktif'}
            </Badge>
            <span
              aria-live="polite"
              className="font-mono text-sm font-medium text-foreground tabular-nums"
              translate="no"
            >
              Sisa waktu {formatCountdownSeconds(remainingSeconds)}
            </span>
          </div>

          <p
            translate="no"
            className="type-display font-mono tracking-[0.22em] text-foreground tabular-nums select-all"
          >
            {otpData.otp}
          </p>

          <p className="type-meta text-muted-foreground">
            Berlaku hingga {formatDateTimeId(otpData.otpExpiresAt)}
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" onClick={handleCopy}>
            {copied ? (
              <CheckCircleIcon data-icon="inline-start" aria-hidden="true" />
            ) : (
              <CopyIcon data-icon="inline-start" aria-hidden="true" />
            )}
            <span>{copied ? 'OTP Disalin' : 'Salin OTP'}</span>
          </Button>

          <Button type="button" disabled={isRotating} onClick={handleRotate}>
            {isRotating ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <ArrowsClockwiseIcon data-icon="inline-start" aria-hidden="true" />
            )}
            <span>{isRotating ? 'Membuat OTP…' : 'Putar OTP Baru'}</span>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
