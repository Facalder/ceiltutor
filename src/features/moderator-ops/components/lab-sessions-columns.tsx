'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { createDataTableColumnHelper } from '@/components/ui/table'
import { formatDateTimeId } from '@/lib/format-id'
import type { AdminLabSessionDto, LabSessionDto, MonitorActiveSessionDto } from '../types'

export function isAdminLabSession(session: LabSessionDto): session is AdminLabSessionDto {
  return 'targetCondition' in session
}

const columnHelper = createDataTableColumnHelper<LabSessionDto>()

export function buildLabSessionColumns({
  isAdmin,
  isTogglePending,
  onToggleGate
}: {
  isAdmin: boolean
  isTogglePending: boolean
  onToggleGate: (session: LabSessionDto, nextOpen: boolean) => void
}) {
  const base = [
    columnHelper.accessor('code', {
      header: 'Kode Sesi',
      cell: (info) => (
        <div className="flex flex-col gap-0.5">
          <span className="font-mono font-medium text-foreground" translate="no">
            {info.getValue()}
          </span>
          <span className="type-meta text-muted-foreground">{info.row.original.title}</span>
        </div>
      )
    }),
    columnHelper.accessor('meetingNumber', {
      header: 'Pertemuan',
      cell: (info) => <span className="tabular-nums">Pertemuan {info.getValue()}</span>
    }),
    columnHelper.display({
      id: 'gate',
      header: 'Gerbang Lab',
      cell: ({ row }) => {
        const item = row.original
        return (
          <div className="flex items-center gap-2.5">
            <Switch
              checked={item.isGateOpen}
              aria-label={`Ubah gerbang ${item.code}`}
              disabled={isTogglePending}
              onCheckedChange={(checked) => onToggleGate(item, checked)}
            />
            <Badge variant="status" dot={item.isGateOpen ? 'success' : 'neutral'}>
              {item.isGateOpen ? 'Terbuka' : 'Tertutup'}
            </Badge>
          </div>
        )
      }
    }),
    columnHelper.display({
      id: 'otpStatus',
      header: 'Status OTP',
      cell: ({ row }) => {
        const status = row.original.otpStatus
        if (!status.hasOtpConfigured) {
          return <span className="type-meta text-muted-foreground">Belum dibuat</span>
        }
        return (
          <div className="flex flex-col gap-0.5">
            <Badge variant="status" dot={status.isOtpActive ? 'info' : 'warning'}>
              {status.isOtpActive ? 'OTP Aktif' : 'OTP Kedaluwarsa'}
            </Badge>
            {status.otpExpiresAt ? (
              <span className="type-meta text-muted-foreground">
                Hingga {formatDateTimeId(status.otpExpiresAt)}
              </span>
            ) : null}
          </div>
        )
      }
    })
  ]

  if (isAdmin) {
    base.push(
      columnHelper.display({
        id: 'targetCondition',
        header: 'Kondisi Target',
        cell: ({ row }) =>
          isAdminLabSession(row.original) ? (
            <Badge variant="outline" translate="no">
              {row.original.targetCondition}
            </Badge>
          ) : null
      })
    )
  }

  return columnHelper.columns(base)
}

export const GATE_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Gerbang' },
  { value: 'true', label: 'Gerbang Terbuka' },
  { value: 'false', label: 'Gerbang Tertutup' }
]

export const MEETING_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Pertemuan' },
  { value: '1', label: 'Pertemuan 1' },
  { value: '2', label: 'Pertemuan 2' },
  { value: '3', label: 'Pertemuan 3' }
]

export function LabSessionsToolbarFilters({
  gateFilter,
  meetingFilter,
  onGateChange,
  onMeetingChange
}: {
  gateFilter: string
  meetingFilter: string
  onGateChange: (value: string) => void
  onMeetingChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="vertical">
        <FieldLabel htmlFor="lab-filter-gate">Status Gerbang</FieldLabel>
        <Select
          name="gateFilter"
          items={GATE_FILTER_ITEMS}
          value={gateFilter}
          onValueChange={(next) => {
            if (next) {
              onGateChange(next)
            }
          }}
        >
          <SelectTrigger id="lab-filter-gate" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {GATE_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field orientation="vertical">
        <FieldLabel htmlFor="lab-filter-meeting">Pertemuan</FieldLabel>
        <Select
          name="meetingFilter"
          items={MEETING_FILTER_ITEMS}
          value={meetingFilter}
          onValueChange={(next) => {
            if (next) {
              onMeetingChange(next)
            }
          }}
        >
          <SelectTrigger id="lab-filter-meeting" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {MEETING_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
    </div>
  )
}

export function LabGateCloseConfirmDialog({
  target,
  isPending,
  onCancel,
  onConfirm
}: {
  target: LabSessionDto | null
  isPending: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <AlertDialog
      open={Boolean(target)}
      onOpenChange={(open) => {
        if (!open && !isPending) {
          onCancel()
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Tutup Gerbang Sesi {target?.code}?</AlertDialogTitle>
          <AlertDialogDescription>
            Peserta baru tidak akan dapat masuk menggunakan OTP selama gerbang sesi ini ditutup.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={isPending}>Batal</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={isPending} onClick={onConfirm}>
            {isPending ? <Spinner data-icon="inline-start" /> : null}
            <span>Tutup Gerbang</span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

const monitorColumnHelper = createDataTableColumnHelper<MonitorActiveSessionDto>()

export const SESSION_MONITOR_COLUMNS = monitorColumnHelper.columns([
  monitorColumnHelper.accessor('nim', {
    header: 'NIM dan Nama',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-code font-medium text-foreground" translate="no">
          {row.original.nim ?? '-'}
        </span>
        <span className="type-meta text-muted-foreground">{row.original.userName}</span>
      </div>
    )
  }),
  monitorColumnHelper.accessor('labSessionCode', {
    header: 'Sesi Lab',
    cell: (info) => (
      <Badge variant="outline" translate="no">
        {info.getValue() ?? 'Tanpa Sesi Lab'}
      </Badge>
    )
  }),
  monitorColumnHelper.accessor('clientLabel', {
    header: 'Perangkat dan IP',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <span className="type-body-sm text-foreground">
          {row.original.clientLabel ?? 'Perangkat Lab'}
        </span>
        <span className="type-code text-muted-foreground" translate="no">
          {row.original.ipAddress ?? '-'}
        </span>
      </div>
    )
  }),
  monitorColumnHelper.accessor('lastSeenAt', {
    header: 'Aktif Terakhir',
    cell: (info) => <span className="type-meta">{formatDateTimeId(info.getValue())}</span>
  }),
  monitorColumnHelper.accessor('expiresAt', {
    header: 'Kedaluwarsa',
    cell: (info) => <span className="type-meta">{formatDateTimeId(info.getValue())}</span>
  })
])
