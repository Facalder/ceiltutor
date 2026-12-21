'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { MarkdownEditor } from '@/components/ui/markdown-editor'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { ProblemMetadataValues } from '../../admin-ui.types'
import type { ProgrammingLanguage } from '../../types'

const LANGUAGE_ITEMS = [
  { value: 'go', label: 'Go' },
  { value: 'java', label: 'Java' }
]

const MEETING_ITEMS = [
  { value: '1', label: 'Pertemuan 1' },
  { value: '2', label: 'Pertemuan 2' },
  { value: '3', label: 'Pertemuan 3' }
]

export function ProblemMetadataFields({
  values,
  isFrozen,
  fieldErrors,
  onChange
}: {
  values: ProblemMetadataValues
  isFrozen: boolean
  fieldErrors: Record<string, string>
  onChange: <K extends keyof ProblemMetadataValues>(key: K, value: ProblemMetadataValues[K]) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Identitas &amp; Taksonomi Masalah</CardTitle>
        <CardDescription>
          Kode soal, versi, bahasa pemrograman, dan deskripsi skenario debugging.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field data-invalid={Boolean(fieldErrors.code) || undefined}>
          <FieldLabel htmlFor="problem-code">Kode Soal</FieldLabel>
          <Input
            id="problem-code"
            name="code"
            autoComplete="off"
            spellCheck={false}
            translate="no"
            placeholder="Contoh: GO_SLICE_OOB_01…"
            className="font-mono uppercase"
            readOnly={isFrozen}
            value={values.code}
            onChange={(event) => onChange('code', event.target.value)}
            aria-invalid={Boolean(fieldErrors.code)}
          />
          {fieldErrors.code ? <FieldError>{fieldErrors.code}</FieldError> : null}
        </Field>

        <Field data-invalid={Boolean(fieldErrors.version) || undefined}>
          <FieldLabel htmlFor="problem-version">Versi</FieldLabel>
          <Input
            id="problem-version"
            name="version"
            autoComplete="off"
            spellCheck={false}
            translate="no"
            placeholder="Contoh: v1.0.0…"
            className="font-mono"
            readOnly={isFrozen}
            value={values.version}
            onChange={(event) => onChange('version', event.target.value)}
            aria-invalid={Boolean(fieldErrors.version)}
          />
          {fieldErrors.version ? <FieldError>{fieldErrors.version}</FieldError> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="problem-language">Bahasa Pemrograman</FieldLabel>
          <Select
            name="language"
            items={LANGUAGE_ITEMS}
            disabled={isFrozen}
            value={values.language}
            onValueChange={(value) => onChange('language', (value as ProgrammingLanguage) ?? 'go')}
          >
            <SelectTrigger id="problem-language">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {LANGUAGE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field className="md:col-span-2" data-invalid={Boolean(fieldErrors.title) || undefined}>
          <FieldLabel htmlFor="problem-title">Judul Paket Soal</FieldLabel>
          <Input
            id="problem-title"
            name="title"
            autoComplete="off"
            placeholder="Contoh: Penjumlahan Slice Melewati Batas…"
            readOnly={isFrozen}
            value={values.title}
            onChange={(event) => onChange('title', event.target.value)}
            aria-invalid={Boolean(fieldErrors.title)}
          />
          {fieldErrors.title ? <FieldError>{fieldErrors.title}</FieldError> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="problem-meeting">Pertemuan Lab</FieldLabel>
          <Select
            name="meetingNumber"
            items={MEETING_ITEMS}
            disabled={isFrozen}
            value={values.meetingNumber}
            onValueChange={(value) => onChange('meetingNumber', value ?? '1')}
          >
            <SelectTrigger id="problem-meeting">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {MEETING_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field data-invalid={Boolean(fieldErrors.topic) || undefined}>
          <FieldLabel htmlFor="problem-topic">Topik</FieldLabel>
          <Input
            id="problem-topic"
            name="topic"
            autoComplete="off"
            placeholder="Contoh: Slice dan Loop…"
            readOnly={isFrozen}
            value={values.topic}
            onChange={(event) => onChange('topic', event.target.value)}
            aria-invalid={Boolean(fieldErrors.topic)}
          />
          {fieldErrors.topic ? <FieldError>{fieldErrors.topic}</FieldError> : null}
        </Field>

        <Field data-invalid={Boolean(fieldErrors.bugCategory) || undefined}>
          <FieldLabel htmlFor="problem-bug-category">Kategori Bug</FieldLabel>
          <Input
            id="problem-bug-category"
            name="bugCategory"
            autoComplete="off"
            placeholder="Contoh: Off-by-one…"
            readOnly={isFrozen}
            value={values.bugCategory}
            onChange={(event) => onChange('bugCategory', event.target.value)}
            aria-invalid={Boolean(fieldErrors.bugCategory)}
          />
          {fieldErrors.bugCategory ? <FieldError>{fieldErrors.bugCategory}</FieldError> : null}
        </Field>

        <Field orientation="horizontal" className="self-end">
          <FieldLabel htmlFor="problem-active">Status Aktif</FieldLabel>
          <Switch
            id="problem-active"
            disabled={isFrozen}
            checked={values.isActive}
            onCheckedChange={(checked) => onChange('isActive', checked)}
          />
        </Field>

        <Field
          className="md:col-span-3"
          data-invalid={Boolean(fieldErrors.referenceFaultLocation) || undefined}
        >
          <FieldLabel htmlFor="problem-fault-location">
            Lokasi Bug Referensi (untuk Evaluator)
          </FieldLabel>
          <Input
            id="problem-fault-location"
            name="referenceFaultLocation"
            autoComplete="off"
            spellCheck={false}
            placeholder="Contoh: Baris 8 pada kondisi loop i <= len(nums)…"
            readOnly={isFrozen}
            value={values.referenceFaultLocation}
            onChange={(event) => onChange('referenceFaultLocation', event.target.value)}
            aria-invalid={Boolean(fieldErrors.referenceFaultLocation)}
          />
          {fieldErrors.referenceFaultLocation ? (
            <FieldError>{fieldErrors.referenceFaultLocation}</FieldError>
          ) : null}
        </Field>

        <Field
          className="md:col-span-3"
          data-invalid={Boolean(fieldErrors.description) || undefined}
        >
          <FieldLabel id="problem-description-label" htmlFor="problem-description">
            Deskripsi Tugas Mahasiswa
          </FieldLabel>
          <MarkdownEditor
            id="problem-description"
            name="description"
            labelledBy="problem-description-label"
            placeholder="Jelaskan skenario bug, gejala yang muncul, dan tujuan debugging…"
            readOnly={isFrozen}
            value={values.description}
            onChange={(next) => onChange('description', next)}
            aria-invalid={Boolean(fieldErrors.description)}
          />
          {fieldErrors.description ? <FieldError>{fieldErrors.description}</FieldError> : null}
        </Field>
      </CardContent>
    </Card>
  )
}
