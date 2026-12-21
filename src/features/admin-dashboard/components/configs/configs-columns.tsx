'use client'

import { LockSimpleIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { createDataTableColumnHelper, type DataTableMoreAction } from '@/components/ui/table'
import { formatDateShortId } from '@/lib/format-id'
import type { ConfigBindingDto, PolicyConfigDto } from '../../types'
import { ActiveStatusBadge } from '../shared/admin-badges'

const policyHelper = createDataTableColumnHelper<PolicyConfigDto>()
const bindingHelper = createDataTableColumnHelper<ConfigBindingDto>()

export const ADMIN_POLICY_COLUMNS = policyHelper.columns([
  policyHelper.accessor('version', {
    header: 'Versi & Nama Policy',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="type-code font-semibold text-foreground" translate="no">
            {row.original.version}
          </span>
          <span className="type-body-sm truncate text-foreground">{row.original.name}</span>
        </div>
        <span className="type-meta text-muted-foreground">
          {row.original.enableHintCeiling
            ? `Ceiling aktif (maks. ${row.original.maxCeiling})`
            : 'Tanpa Hint Ceiling (Control Baseline)'}
        </span>
      </div>
    )
  }),
  policyHelper.display({
    id: 'rulesSummary',
    header: 'Syarat Bukti',
    cell: ({ row }) => {
      const p = row.original
      return (
        <div className="flex flex-wrap items-center gap-1">
          {p.requireExpectedOutputForHc1 ? <Badge variant="outline">HC1</Badge> : null}
          {p.requireTracingForHc2 ? <Badge variant="outline">HC2</Badge> : null}
          {p.requireHypothesisForHc3 ? <Badge variant="outline">HC3</Badge> : null}
        </div>
      )
    }
  }),
  policyHelper.display({
    id: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <ActiveStatusBadge isActive={row.original.isActive} isFrozen={row.original.isFrozen} />
    )
  }),
  policyHelper.accessor('updatedAt', {
    header: 'Diperbarui',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function buildPolicyMoreActions(
  policy: PolicyConfigDto,
  onFreeze: (target: PolicyConfigDto) => void
): DataTableMoreAction<PolicyConfigDto>[] {
  return [
    {
      id: 'freeze-policy',
      label: 'Bekukan Policy',
      icon: <LockSimpleIcon className="size-4" aria-hidden="true" />,
      disabled: policy.isFrozen,
      onSelect: onFreeze
    }
  ]
}

export const ADMIN_BINDING_COLUMNS = bindingHelper.columns([
  bindingHelper.accessor('name', {
    header: 'Nama Binding',
    cell: ({ row }) => (
      <div className="flex min-w-0 flex-col gap-0.5">
        <span className="font-medium text-foreground">{row.original.name}</span>
        <span className="type-code text-muted-foreground" translate="no">
          {row.original.scopeType}
          {row.original.scopeTargetId ? ` (${row.original.scopeTargetId.slice(0, 8)})` : ''}
        </span>
      </div>
    )
  }),
  bindingHelper.accessor('targetCondition', {
    header: 'Target Kondisi',
    cell: (info) => (
      <Badge variant="outline" className="uppercase" translate="no">
        {info.getValue() ?? 'SEMUA'}
      </Badge>
    )
  }),
  bindingHelper.accessor('priority', {
    header: 'Prioritas',
    cell: (info) => <span className="font-mono tabular-nums">{info.getValue()}</span>
  }),
  bindingHelper.display({
    id: 'status',
    header: 'Status',
    cell: ({ row }) => <ActiveStatusBadge isActive={row.original.isActive} />
  }),
  bindingHelper.accessor('updatedAt', {
    header: 'Diperbarui',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])
