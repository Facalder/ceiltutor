'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import type { ConfigScopeType } from '../../types'
import type { BindingFormValues } from './configs-ui.types'

const SCOPE_ITEMS = [
  { value: 'global', label: 'Global (Default Eksperimen)' },
  { value: 'cohort', label: 'Cohort / Kelompok Mahasiswa' },
  { value: 'session', label: 'Sesi Lab Tertentu' }
]

const CONDITION_ITEMS = [
  { value: 'all', label: 'Semua Kondisi (null)' },
  { value: 'treatment', label: 'Treatment (HC0-HC3)' },
  { value: 'control', label: 'Control' },
  { value: 'pilot', label: 'Pilot' }
]

export function BindingScopeFields({
  values,
  fieldErrors,
  onChange
}: {
  values: BindingFormValues
  fieldErrors: Record<string, string>
  onChange: <K extends keyof BindingFormValues>(key: K, value: BindingFormValues[K]) => void
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Cakupan &amp; Prioritas Resolusi</CardTitle>
        <CardDescription>
          Binding dengan prioritas lebih tinggi dan cakupan spesifik menang saat resolusi.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
          <FieldLabel htmlFor="binding-name">Nama Binding</FieldLabel>
          <Input
            id="binding-name"
            name="name"
            autoComplete="off"
            placeholder="Contoh: Binding Utama Eksperimen…"
            value={values.name}
            onChange={(event) => onChange('name', event.target.value)}
            aria-invalid={Boolean(fieldErrors.name)}
          />
          {fieldErrors.name ? <FieldError>{fieldErrors.name}</FieldError> : null}
        </Field>

        <Field>
          <FieldLabel htmlFor="binding-priority">Prioritas (0-10000)</FieldLabel>
          <Input
            id="binding-priority"
            name="priority"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Contoh: 100…"
            min={0}
            max={10000}
            value={values.priority}
            onChange={(event) => onChange('priority', event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="binding-scope">Cakupan (Scope)</FieldLabel>
          <Select
            name="scopeType"
            items={SCOPE_ITEMS}
            value={values.scopeType}
            onValueChange={(value) => onChange('scopeType', (value as ConfigScopeType) ?? 'global')}
          >
            <SelectTrigger id="binding-scope">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {SCOPE_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="binding-condition">Target Kondisi</FieldLabel>
          <Select
            name="targetCondition"
            items={CONDITION_ITEMS}
            value={values.targetCondition}
            onValueChange={(value) => onChange('targetCondition', value ?? 'all')}
          >
            <SelectTrigger id="binding-condition">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {CONDITION_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        {values.scopeType !== 'global' ? (
          <Field
            className="md:col-span-2"
            data-invalid={Boolean(fieldErrors.scopeTargetId) || undefined}
          >
            <FieldLabel htmlFor="binding-target-id">
              UUID Target Cakupan ({values.scopeType})
            </FieldLabel>
            <Input
              id="binding-target-id"
              name="scopeTargetId"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              className="font-mono"
              placeholder="Contoh: UUID cohort atau sesi lab terkait…"
              value={values.scopeTargetId}
              onChange={(event) => onChange('scopeTargetId', event.target.value)}
              aria-invalid={Boolean(fieldErrors.scopeTargetId)}
            />
            {fieldErrors.scopeTargetId ? (
              <FieldError>{fieldErrors.scopeTargetId}</FieldError>
            ) : null}
          </Field>
        ) : null}
      </CardContent>
    </Card>
  )
}
