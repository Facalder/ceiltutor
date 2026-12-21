'use client'

import { CaretDownIcon, PlusIcon, TrashIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { BulkStudentDraftRow } from '../../admin-ui.types'
import { BULK_GROUP_OPTIONS } from './bulk-import-helpers'

export interface BulkManualRowsEditorProps {
  rows: readonly BulkStudentDraftRow[]
  maxRows?: number
  onUpdateRow: (key: string, field: keyof Omit<BulkStudentDraftRow, 'key'>, value: string) => void
  onAddRow: () => void
  onRemoveRow: (key: string) => void
}

export function BulkManualRowsEditor({
  rows,
  maxRows = 100,
  onUpdateRow,
  onAddRow,
  onRemoveRow
}: BulkManualRowsEditorProps) {
  return (
    <div className="flex flex-col gap-3">
      {rows.map((row, index) => {
        const rowNum = index + 1
        const nameId = `bulk-name-${row.key}`
        const emailId = `bulk-email-${row.key}`
        const nimId = `bulk-nim-${row.key}`
        const groupId = `bulk-group-${row.key}`
        const pinId = `bulk-pin-${row.key}`
        const hasOptionalValues =
          row.experimentGroup !== 'unassigned' || row.initialPin.trim().length > 0

        return (
          <div key={row.key} className="flex flex-col gap-3 rounded-xl bg-surface p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="type-label text-muted-foreground tabular-nums">
                Peserta #{rowNum}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                onClick={() => onRemoveRow(row.key)}
                aria-label={`Hapus baris peserta ke-${rowNum}`}
              >
                <TrashIcon aria-hidden="true" />
              </Button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor={nameId}>Nama Lengkap</FieldLabel>
                <Input
                  id={nameId}
                  name={`students[${index}].name`}
                  autoComplete="off"
                  placeholder="Contoh: Budi Santoso…"
                  value={row.name}
                  onChange={(event) => onUpdateRow(row.key, 'name', event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor={emailId}>Email</FieldLabel>
                <Input
                  id={emailId}
                  name={`students[${index}].email`}
                  type="email"
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  placeholder="budi@student.ac.id…"
                  value={row.email}
                  onChange={(event) => onUpdateRow(row.key, 'email', event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor={nimId}>NIM</FieldLabel>
                <Input
                  id={nimId}
                  name={`students[${index}].nim`}
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  placeholder="2201020045…"
                  value={row.nim}
                  onChange={(event) => onUpdateRow(row.key, 'nim', event.target.value)}
                />
              </Field>
            </div>

            <Collapsible>
              <CollapsibleTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="group/opt w-full justify-between px-2"
                  />
                }
              >
                <span className="flex items-center gap-2">
                  <span>Opsi tambahan (Grup &amp; PIN awal)</span>
                  {hasOptionalValues ? (
                    <Badge variant="outline">
                      {row.experimentGroup !== 'unassigned' ? row.experimentGroup : 'PIN diisi'}
                    </Badge>
                  ) : null}
                </span>
                <CaretDownIcon
                  className="size-4 transition-transform duration-200 group-data-panel-open/opt:rotate-180"
                  aria-hidden="true"
                />
              </CollapsibleTrigger>

              <CollapsibleContent className="pt-3">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Field>
                    <FieldLabel htmlFor={groupId}>Grup Eksperimen (Opsional)</FieldLabel>
                    <Select
                      name={`students[${index}].experimentGroup`}
                      items={BULK_GROUP_OPTIONS}
                      value={row.experimentGroup}
                      onValueChange={(value) =>
                        onUpdateRow(row.key, 'experimentGroup', value ?? 'unassigned')
                      }
                    >
                      <SelectTrigger id={groupId} className="w-full">
                        <SelectValue placeholder="Pilih grup…" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {BULK_GROUP_OPTIONS.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                  </Field>

                  <Field>
                    <FieldLabel htmlFor={pinId}>PIN Awal (Opsional)</FieldLabel>
                    <Input
                      id={pinId}
                      name={`students[${index}].initialPin`}
                      autoComplete="off"
                      inputMode="numeric"
                      spellCheck={false}
                      translate="no"
                      maxLength={6}
                      placeholder="6 digit…"
                      value={row.initialPin}
                      onChange={(event) => onUpdateRow(row.key, 'initialPin', event.target.value)}
                    />
                  </Field>
                </div>
              </CollapsibleContent>
            </Collapsible>
          </div>
        )
      })}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          disabled={rows.length >= maxRows}
          onClick={onAddRow}
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Tambah Baris Peserta
        </Button>
        <span className="type-meta text-muted-foreground tabular-nums">
          {rows.length} / {maxRows} baris
        </span>
      </div>
    </div>
  )
}
