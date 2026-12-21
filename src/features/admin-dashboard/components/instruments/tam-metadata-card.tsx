'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { buildFieldDescribedBy } from '@/components/ui/form'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

export function TamMetadataCard({
  version,
  setVersion,
  scaleMin,
  setScaleMin,
  scaleMax,
  setScaleMax,
  title,
  setTitle,
  isActive,
  setIsActive,
  description,
  setDescription,
  scaleLabelsJson,
  setScaleLabelsJson,
  isFrozen,
  fieldErrors
}: {
  version: string
  setVersion: (v: string) => void
  scaleMin: string
  setScaleMin: (v: string) => void
  scaleMax: string
  setScaleMax: (v: string) => void
  title: string
  setTitle: (v: string) => void
  isActive: boolean
  setIsActive: (v: boolean) => void
  description: string
  setDescription: (v: string) => void
  scaleLabelsJson: string
  setScaleLabelsJson: (v: string) => void
  isFrozen: boolean
  fieldErrors: Record<string, string>
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Metadata &amp; Skala Likert</CardTitle>
        <CardDescription>
          Tentukan rentang nilai skala (misal 1-7) dan label penjangkar.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field data-invalid={Boolean(fieldErrors.version) || undefined}>
          <FieldLabel htmlFor="tam-version">Versi Instrumen</FieldLabel>
          <Input
            id="tam-version"
            name="version"
            autoComplete="off"
            spellCheck={false}
            translate="no"
            placeholder="Contoh: tam-v1…"
            className="font-mono"
            readOnly={isFrozen}
            value={version}
            onChange={(e) => setVersion(e.target.value)}
            aria-invalid={Boolean(fieldErrors.version)}
          />
          {fieldErrors.version ? <FieldError>{fieldErrors.version}</FieldError> : null}
        </Field>
        <Field>
          <FieldLabel htmlFor="tam-scale-min">Skala Minimum</FieldLabel>
          <Input
            id="tam-scale-min"
            name="scaleMin"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="1…"
            readOnly={isFrozen}
            value={scaleMin}
            onChange={(e) => setScaleMin(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="tam-scale-max">Skala Maksimum</FieldLabel>
          <Input
            id="tam-scale-max"
            name="scaleMax"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="7…"
            readOnly={isFrozen}
            value={scaleMax}
            onChange={(e) => setScaleMax(e.target.value)}
          />
        </Field>
        <Field className="md:col-span-2" data-invalid={Boolean(fieldErrors.title) || undefined}>
          <FieldLabel htmlFor="tam-title">Judul Kuesioner</FieldLabel>
          <Input
            id="tam-title"
            name="title"
            autoComplete="off"
            placeholder="Contoh: Kuesioner Persepsi Penggunaan Tutor…"
            readOnly={isFrozen}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-invalid={Boolean(fieldErrors.title)}
          />
          {fieldErrors.title ? <FieldError>{fieldErrors.title}</FieldError> : null}
        </Field>
        <Field orientation="horizontal" className="self-end">
          <FieldLabel htmlFor="tam-active">Status Aktif</FieldLabel>
          <Switch
            id="tam-active"
            name="isActive"
            disabled={isFrozen}
            checked={isActive}
            onCheckedChange={setIsActive}
          />
        </Field>
        <Field className="md:col-span-3">
          <FieldLabel htmlFor="tam-desc">Petunjuk Pengisian (Opsional)</FieldLabel>
          <Textarea
            id="tam-desc"
            name="description"
            autoComplete="off"
            placeholder="Tuliskan petunjuk pengisian untuk mahasiswa…"
            rows={2}
            readOnly={isFrozen}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field
          className="md:col-span-3"
          data-invalid={Boolean(fieldErrors.scaleLabels) || undefined}
        >
          <FieldLabel htmlFor="tam-scale-labels">Label Skala Likert (JSON)</FieldLabel>
          <Textarea
            id="tam-scale-labels"
            name="scaleLabelsJson"
            autoComplete="off"
            spellCheck={false}
            translate="no"
            placeholder='Contoh: {"1": "Sangat Tidak Setuju", "7": "Sangat Setuju"}…'
            rows={4}
            className="font-mono"
            readOnly={isFrozen}
            value={scaleLabelsJson}
            onChange={(e) => setScaleLabelsJson(e.target.value)}
            aria-invalid={Boolean(fieldErrors.scaleLabels)}
            aria-describedby={buildFieldDescribedBy(
              'tam-scale-labels',
              true,
              Boolean(fieldErrors.scaleLabels)
            )}
          />
          <FieldDescription id="tam-scale-labels-description">
            Pemetaan angka skala ke label teks bagi peserta.
          </FieldDescription>
          {fieldErrors.scaleLabels ? (
            <FieldError id="tam-scale-labels-error">{fieldErrors.scaleLabels}</FieldError>
          ) : null}
        </Field>
      </CardContent>
    </Card>
  )
}
