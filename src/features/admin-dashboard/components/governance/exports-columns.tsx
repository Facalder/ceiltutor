'use client'

import { DownloadSimpleIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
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
import { EXPERIMENT_GROUPS } from '@/shared/constants'
import type { ExperimentGroup } from '../../types'

const rq1Helper = createDataTableColumnHelper<{
  blindCode: string
  participantCode: string
  condition: ExperimentGroup
  problemCode: string
  turnIndex: number
  lockedCeiling: string | null
  consensusFinalLabel: string | null
}>()

const rq2Helper = createDataTableColumnHelper<{
  responseId: string
  participantCode: string
  instrumentVersion: string
  condition: ExperimentGroup
  puMean: number | null
  peouMean: number | null
}>()

export const RQ1_COLUMNS = rq1Helper.columns([
  rq1Helper.accessor('blindCode', {
    header: 'Blind & Participant Code',
    cell: ({ row }) => (
      <div className="type-code flex flex-col gap-0.5">
        <span className="font-semibold text-foreground">{row.original.blindCode}</span>
        <span className="text-muted-foreground">{row.original.participantCode}</span>
      </div>
    )
  }),
  rq1Helper.accessor('condition', {
    header: 'Kondisi',
    cell: (info) => (
      <Badge variant="outline" className="uppercase">
        {info.getValue()}
      </Badge>
    )
  }),
  rq1Helper.display({
    id: 'problemTurn',
    header: 'Soal & Turn',
    cell: ({ row }) => (
      <span className="type-code">
        {row.original.problemCode} (#{row.original.turnIndex})
      </span>
    )
  }),
  rq1Helper.accessor('lockedCeiling', {
    header: 'Ceiling',
    cell: (info) => <span className="type-code">{info.getValue() ?? '-'}</span>
  }),
  rq1Helper.accessor('consensusFinalLabel', {
    header: 'Label Final',
    cell: (info) => <span className="type-code">{info.getValue() ?? '-'}</span>
  })
])

export const RQ2_COLUMNS = rq2Helper.columns([
  rq2Helper.accessor('participantCode', {
    header: 'Kode Partisipan',
    cell: (info) => <span className="type-code font-semibold">{info.getValue()}</span>
  }),
  rq2Helper.accessor('instrumentVersion', {
    header: 'Versi TAM',
    cell: (info) => <span className="type-code">{info.getValue()}</span>
  }),
  rq2Helper.accessor('condition', {
    header: 'Kondisi',
    cell: (info) => (
      <Badge variant="outline" className="uppercase">
        {info.getValue()}
      </Badge>
    )
  }),
  rq2Helper.accessor('puMean', {
    header: 'Rata-rata PU',
    cell: (info) => (
      <span className="type-code">
        {info.getValue() === null ? '-' : info.getValue()?.toFixed(2)}
      </span>
    )
  }),
  rq2Helper.accessor('peouMean', {
    header: 'Rata-rata PEOU',
    cell: (info) => (
      <span className="type-code">
        {info.getValue() === null ? '-' : info.getValue()?.toFixed(2)}
      </span>
    )
  })
])

export const EXPORT_CONDITION_ITEMS = [
  { value: 'all', label: 'Semua Kondisi' },
  ...EXPERIMENT_GROUPS.map((g) => ({ value: g, label: g }))
]

export const EXPORT_MEETING_ITEMS = [
  { value: 'all', label: 'Semua Pertemuan' },
  { value: '1', label: 'Pertemuan 1' },
  { value: '2', label: 'Pertemuan 2' },
  { value: '3', label: 'Pertemuan 3' }
]

export interface ExportFilterCardProps {
  title: string
  description: string
  downloadLabel: string
  isDownloading: boolean
  onDownload: () => void
  condition: string
  onConditionChange: (value: string) => void
  conditionAriaLabel: string
  secondaryItems: Array<{ value: string; label: string }>
  secondaryValue: string
  onSecondaryChange: (value: string) => void
  secondaryAriaLabel: string
  secondaryWidthClass: string
  includeExcluded: boolean
  onIncludeExcludedChange: (checked: boolean) => void
  switchId: string
  isDirty: boolean
  activeCount: number
  isFetching: boolean
  onApply: () => void
  onReset: () => void
}

export function ExportFilterCard({
  title,
  description,
  downloadLabel,
  isDownloading,
  onDownload,
  condition,
  onConditionChange,
  conditionAriaLabel,
  secondaryItems,
  secondaryValue,
  onSecondaryChange,
  secondaryAriaLabel,
  secondaryWidthClass,
  includeExcluded,
  onIncludeExcludedChange,
  switchId,
  isDirty,
  activeCount,
  isFetching,
  onApply,
  onReset
}: ExportFilterCardProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button disabled={isDownloading} onClick={onDownload}>
            {isDownloading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadSimpleIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {downloadLabel}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-3">
        <Select
          name="condition"
          items={EXPORT_CONDITION_ITEMS}
          value={condition}
          onValueChange={(v) => onConditionChange(v ?? 'all')}
        >
          <SelectTrigger className="w-full sm:w-44" aria-label={conditionAriaLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {EXPORT_CONDITION_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          name="secondaryFilter"
          items={secondaryItems}
          value={secondaryValue}
          onValueChange={(v) => onSecondaryChange(v ?? 'all')}
        >
          <SelectTrigger className={secondaryWidthClass} aria-label={secondaryAriaLabel}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {secondaryItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Field orientation="horizontal" className="w-auto">
          <Switch
            id={switchId}
            checked={includeExcluded}
            onCheckedChange={onIncludeExcludedChange}
          />
          <FieldLabel htmlFor={switchId}>Sertakan Peserta Eksklusi</FieldLabel>
        </Field>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={!isDirty || isFetching}
            onClick={onApply}
          >
            Terapkan Filter
          </Button>
          {activeCount > 0 || isDirty ? (
            <Button type="button" variant="ghost" onClick={onReset}>
              Reset
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  )
}
