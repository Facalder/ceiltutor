'use client'

import { LockSimpleIcon } from '@phosphor-icons/react'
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
import { createDataTableColumnHelper, type DataTableMoreAction } from '@/components/ui/table'
import { formatDateShortId, formatDateTimeId } from '@/lib/format-id'
import { LLM_CALL_STATUSES, LLM_STAGES } from '@/shared/constants'
import type { LlmCallLogDto, LlmConfigDto } from '../../types'
import { ActiveStatusBadge, LlmCallStatusBadge } from '../shared/admin-badges'

const llmHelper = createDataTableColumnHelper<LlmConfigDto>()
const logHelper = createDataTableColumnHelper<LlmCallLogDto>()

export const ADMIN_LLM_COLUMNS = llmHelper.columns([
  llmHelper.accessor('name', {
    header: 'Konfigurasi Model',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-foreground">{row.original.name}</span>
          <Badge variant="outline" className="font-mono" translate="no">
            {row.original.version}
          </Badge>
        </div>
        <span className="type-code text-muted-foreground" translate="no">
          {row.original.modelId}
        </span>
      </div>
    )
  }),
  llmHelper.display({
    id: 'secretKey',
    header: 'Env Key & Parameter',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-1.5">
          <span className="type-code text-foreground" translate="no">
            {row.original.apiKeyEnvKey}
          </span>
          <Badge
            variant="status"
            dot={row.original.hasConfiguredSecret ? 'success' : 'destructive'}
          >
            {row.original.hasConfiguredSecret ? 'Tersedia' : 'Kosong'}
          </Badge>
        </div>
        <span className="type-code text-muted-foreground">
          T={row.original.temperature} | topP={row.original.topP} | prio={row.original.priority}
        </span>
      </div>
    )
  }),
  llmHelper.display({
    id: 'health',
    header: 'Kesehatan & Status',
    cell: ({ row }) => (
      <div className="flex flex-col gap-1">
        <ActiveStatusBadge isActive={row.original.isActive} isFrozen={row.original.isFrozen} />
        {row.original.cooldownUntil ? (
          <span className="type-meta text-warning-text">
            Cooldown hingga {formatDateShortId(row.original.cooldownUntil)}
          </span>
        ) : null}
      </div>
    )
  }),
  llmHelper.accessor('updatedAt', {
    header: 'Diperbarui',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function buildLlmMoreActions(
  llm: LlmConfigDto,
  onFreeze: (target: LlmConfigDto) => void
): DataTableMoreAction<LlmConfigDto>[] {
  return [
    {
      id: 'freeze-llm',
      label: 'Bekukan Konfigurasi',
      icon: <LockSimpleIcon className="size-4" aria-hidden="true" />,
      disabled: llm.isFrozen,
      onSelect: onFreeze
    }
  ]
}

export const ADMIN_LLM_LOG_COLUMNS = logHelper.columns([
  logHelper.accessor('createdAt', {
    header: 'Waktu',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateTimeId(info.getValue())}</span>
    )
  }),
  logHelper.display({
    id: 'stageModel',
    header: 'Stage & Model',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" translate="no">
            {row.original.stage}
          </Badge>
          <span className="type-meta text-muted-foreground uppercase" translate="no">
            {row.original.condition}
          </span>
        </div>
        <span className="type-code text-foreground" translate="no">
          {row.original.modelId}
        </span>
      </div>
    )
  }),
  logHelper.accessor('status', {
    header: 'Status',
    cell: ({ row }) => (
      <div className="flex flex-col gap-0.5">
        <LlmCallStatusBadge status={row.original.status} />
        {row.original.errorCode ? (
          <span className="type-code text-destructive" translate="no">
            {row.original.errorCode}
          </span>
        ) : null}
      </div>
    )
  }),
  logHelper.display({
    id: 'latencyTokens',
    header: 'Latensi & Token',
    cell: ({ row }) => (
      <div className="type-code flex flex-col gap-0.5">
        <span>{row.original.durationMs} ms</span>
        <span className="text-muted-foreground">
          {row.original.totalTokens === null ? '-' : `${row.original.totalTokens} tok`}
        </span>
      </div>
    )
  })
])

const STAGE_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Stage' },
  ...LLM_STAGES.map((stage) => ({ value: stage, label: stage }))
]

const STATUS_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Status' },
  ...LLM_CALL_STATUSES.map((status) => ({ value: status, label: status }))
]

export function LlmCallLogFilters({
  stageFilter,
  onStageFilterChange,
  statusFilter,
  onStatusFilterChange
}: {
  stageFilter: string
  onStageFilterChange: (value: string) => void
  statusFilter: string
  onStatusFilterChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="vertical">
        <FieldLabel htmlFor="llm-filter-stage">Stage Panggilan</FieldLabel>
        <Select
          name="stageFilter"
          items={STAGE_FILTER_ITEMS}
          value={stageFilter}
          onValueChange={(value) => onStageFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="llm-filter-stage" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {STAGE_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="vertical">
        <FieldLabel htmlFor="llm-filter-status">Status Panggilan</FieldLabel>
        <Select
          name="statusFilter"
          items={STATUS_FILTER_ITEMS}
          value={statusFilter}
          onValueChange={(value) => onStatusFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="llm-filter-status" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {STATUS_FILTER_ITEMS.map((item) => (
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
