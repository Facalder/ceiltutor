'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import type { BindingFormValues } from './configs-ui.types'

type OptionItem = { value: string; label: string }

export function BindingArtifactFields({
  values,
  policyItems,
  promptItems,
  llmItems,
  tamItems,
  consentItems,
  fieldErrors,
  onChange
}: {
  values: BindingFormValues
  policyItems: OptionItem[]
  promptItems: OptionItem[]
  llmItems: OptionItem[]
  tamItems: OptionItem[]
  consentItems: OptionItem[]
  fieldErrors: Record<string, string>
  onChange: <K extends keyof BindingFormValues>(key: K, value: BindingFormValues[K]) => void
}) {
  const selectors: Array<{
    id: string
    label: string
    key:
      | 'policyConfigId'
      | 'promptConfigId'
      | 'llmConfigId'
      | 'tamInstrumentId'
      | 'consentProtocolId'
    items: OptionItem[]
  }> = [
    {
      id: 'binding-policy',
      label: 'Policy Hint Ceiling',
      key: 'policyConfigId',
      items: policyItems
    },
    { id: 'binding-prompt', label: 'Prompt Tutor', key: 'promptConfigId', items: promptItems },
    { id: 'binding-llm', label: 'Model LLM', key: 'llmConfigId', items: llmItems },
    { id: 'binding-tam', label: 'Instrumen TAM', key: 'tamInstrumentId', items: tamItems },
    {
      id: 'binding-consent',
      label: 'Protokol Consent',
      key: 'consentProtocolId',
      items: consentItems
    }
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pemetaan Artefak Konfigurasi</CardTitle>
        <CardDescription>
          Pilih versi artefak yang ditautkan atau biarkan mengikuti fallback global aktif.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {selectors.map((sel) => (
          <Field key={sel.id}>
            <FieldLabel htmlFor={sel.id}>{sel.label}</FieldLabel>
            <Select
              name={sel.key}
              items={sel.items}
              value={values[sel.key]}
              onValueChange={(value) => onChange(sel.key, value ?? 'none')}
            >
              <SelectTrigger id={sel.id}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {sel.items.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        ))}

        <Field orientation="horizontal" className="self-end">
          <FieldLabel htmlFor="binding-active">Status Binding Aktif</FieldLabel>
          <Switch
            id="binding-active"
            checked={values.isActive}
            onCheckedChange={(checked) => onChange('isActive', checked)}
          />
        </Field>

        <Field
          className="md:col-span-2"
          data-invalid={Boolean(fieldErrors.extraOverrides) || undefined}
        >
          <FieldLabel htmlFor="binding-overrides">Extra Overrides JSON (Opsional)</FieldLabel>
          <Textarea
            id="binding-overrides"
            name="extraOverridesJson"
            rows={4}
            autoComplete="off"
            spellCheck={false}
            translate="no"
            className="font-mono"
            placeholder='Contoh: {"maxOutputTokens": 1024}…'
            value={values.extraOverridesJson}
            onChange={(event) => onChange('extraOverridesJson', event.target.value)}
            aria-invalid={Boolean(fieldErrors.extraOverrides)}
          />
          <FieldDescription>
            Isi objek JSON datar jika membutuhkan override tambahan.
          </FieldDescription>
          {fieldErrors.extraOverrides ? (
            <FieldError>{fieldErrors.extraOverrides}</FieldError>
          ) : null}
        </Field>
      </CardContent>
    </Card>
  )
}
