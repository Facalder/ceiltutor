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
import { formatDateShortId } from '@/lib/format-id'
import type { AdminProblemDto } from '../../types'
import { ActiveStatusBadge } from '../shared/admin-badges'

const columnHelper = createDataTableColumnHelper<AdminProblemDto>()

export const ADMIN_PROBLEM_COLUMNS = columnHelper.columns([
  columnHelper.accessor('code', {
    header: 'Paket Soal',
    cell: ({ row }) => {
      const problem = row.original
      return (
        <div className="flex min-w-0 flex-col gap-0.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="type-code font-semibold text-foreground" translate="no">
              {problem.code}
            </span>
            <Badge variant="outline" className="font-mono" translate="no">
              {problem.version}
            </Badge>
          </div>
          <span className="type-meta truncate text-muted-foreground">{problem.title}</span>
        </div>
      )
    }
  }),
  columnHelper.display({
    id: 'languageMeeting',
    header: 'Bahasa & Pertemuan',
    cell: ({ row }) => {
      const problem = row.original
      return (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="secondary" className="uppercase" translate="no">
            {problem.language}
          </Badge>
          <span className="type-meta text-muted-foreground">Pertemuan {problem.meetingNumber}</span>
        </div>
      )
    }
  }),
  columnHelper.display({
    id: 'topicCategory',
    header: 'Topik & Kategori Bug',
    cell: ({ row }) => {
      const problem = row.original
      return (
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="type-body-sm truncate text-foreground">{problem.topic}</span>
          <span className="type-meta truncate text-muted-foreground">{problem.bugCategory}</span>
        </div>
      )
    }
  }),
  columnHelper.display({
    id: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <ActiveStatusBadge isActive={row.original.isActive} isFrozen={row.original.isFrozen} />
    )
  }),
  columnHelper.accessor('updatedAt', {
    header: 'Diperbarui',
    cell: (info) => (
      <span className="type-meta text-muted-foreground">{formatDateShortId(info.getValue())}</span>
    )
  })
])

export function buildProblemMoreActions(
  problem: AdminProblemDto,
  onFreeze: (target: AdminProblemDto) => void
): DataTableMoreAction<AdminProblemDto>[] {
  return [
    {
      id: 'freeze-problem',
      label: 'Bekukan Paket Soal',
      icon: <LockSimpleIcon className="size-4" aria-hidden="true" />,
      disabled: problem.isFrozen,
      onSelect: onFreeze
    }
  ]
}

const LANGUAGE_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Bahasa' },
  { value: 'go', label: 'Go' },
  { value: 'java', label: 'Java' }
]

const MEETING_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Pertemuan' },
  { value: '1', label: 'Pertemuan 1' },
  { value: '2', label: 'Pertemuan 2' },
  { value: '3', label: 'Pertemuan 3' }
]

const FROZEN_FILTER_ITEMS = [
  { value: 'all', label: 'Semua Kunci' },
  { value: 'frozen', label: 'Dibekukan' },
  { value: 'draft', label: 'Draf' }
]

export function ProblemsToolbarFilters({
  languageFilter,
  onLanguageFilterChange,
  meetingFilter,
  onMeetingFilterChange,
  frozenFilter,
  onFrozenFilterChange
}: {
  languageFilter: string
  onLanguageFilterChange: (value: string) => void
  meetingFilter: string
  onMeetingFilterChange: (value: string) => void
  frozenFilter: string
  onFrozenFilterChange: (value: string) => void
}) {
  return (
    <div className="flex flex-col gap-3">
      <Field orientation="vertical">
        <FieldLabel htmlFor="problems-filter-language">Bahasa Pemrograman</FieldLabel>
        <Select
          name="languageFilter"
          items={LANGUAGE_FILTER_ITEMS}
          value={languageFilter}
          onValueChange={(value) => onLanguageFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="problems-filter-language" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {LANGUAGE_FILTER_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>

      <Field orientation="vertical">
        <FieldLabel htmlFor="problems-filter-meeting">Pertemuan</FieldLabel>
        <Select
          name="meetingFilter"
          items={MEETING_FILTER_ITEMS}
          value={meetingFilter}
          onValueChange={(value) => onMeetingFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="problems-filter-meeting" className="w-full">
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

      <Field orientation="vertical">
        <FieldLabel htmlFor="problems-filter-frozen">Status Pembekuan</FieldLabel>
        <Select
          name="frozenFilter"
          items={FROZEN_FILTER_ITEMS}
          value={frozenFilter}
          onValueChange={(value) => onFrozenFilterChange(value ?? 'all')}
        >
          <SelectTrigger id="problems-filter-frozen" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {FROZEN_FILTER_ITEMS.map((item) => (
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
