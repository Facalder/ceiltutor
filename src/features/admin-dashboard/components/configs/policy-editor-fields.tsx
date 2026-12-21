'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { HINT_CEILINGS } from '@/shared/constants'
import type { HintCeiling } from '../../types'
import type { PolicyFormValues } from './configs-ui.types'

const CEILING_ITEMS = HINT_CEILINGS.map((ceiling) => ({
  value: ceiling,
  label: ceiling
}))

const STEP_JUMP_ITEMS = [
  { value: 'none', label: 'Tanpa Batas Lonjakan' },
  { value: '1', label: 'Maksimal 1 Level / Turn' },
  { value: '2', label: 'Maksimal 2 Level / Turn' },
  { value: '3', label: 'Maksimal 3 Level / Turn' }
]

const TOGGLE_RULES: Array<{
  key: keyof Pick<
    PolicyFormValues,
    | 'enableHintCeiling'
    | 'requireExpectedOutputForHc1'
    | 'requireTracingForHc2'
    | 'requireHypothesisForHc3'
    | 'requireObservedCodeAreaForHc3'
    | 'allowDirectSolution'
    | 'cumulativeEvidenceEnabled'
    | 'monotonicCeiling'
    | 'strictStepProgression'
    | 'holdOnDirectSolutionRequest'
    | 'isActive'
  >
  label: string
  description: string
}> = [
  {
    key: 'enableHintCeiling',
    label: 'Aktifkan Policy Hint Ceiling',
    description: 'Batasi ceiling HC0-HC3 secara deterministik berdasar bukti proses.'
  },
  {
    key: 'requireExpectedOutputForHc1',
    label: 'Wajib Expected Output untuk HC1',
    description: 'Mahasiswa perlu menyatakan output yang diharapkan untuk naik ke HC1.'
  },
  {
    key: 'requireTracingForHc2',
    label: 'Wajib Tracing Eksekusi untuk HC2',
    description: 'Mahasiswa perlu menunjukkan pelacakan nilai atau alur untuk naik ke HC2.'
  },
  {
    key: 'requireHypothesisForHc3',
    label: 'Wajib Hipotesis Bug untuk HC3',
    description: 'Mahasiswa perlu mengajukan hipotesis penyebab bug untuk naik ke HC3.'
  },
  {
    key: 'requireObservedCodeAreaForHc3',
    label: 'Wajib Area Kode Teramati untuk HC3',
    description: 'Pastikan mahasiswa menyebutkan baris atau bagian kode yang dianalisis.'
  },
  {
    key: 'cumulativeEvidenceEnabled',
    label: 'Akumulasi Bukti Lintas Turn',
    description: 'Gabungkan bukti valid yang sudah terkumpul pada turn sebelumnya.'
  },
  {
    key: 'monotonicCeiling',
    label: 'Ceiling Monotonik (Tidak Turun)',
    description: 'Jaga ceiling tidak turun di bawah level tertinggi yang pernah diraih.'
  },
  {
    key: 'strictStepProgression',
    label: 'Progresi Berurutan HC0 -> HC1 -> HC2 -> HC3',
    description: 'Cegah lonjakan langsung ke level tinggi tanpa bukti berjenjang.'
  },
  {
    key: 'holdOnDirectSolutionRequest',
    label: 'Tahan Naik Saat Meminta Solusi Langsung',
    description: 'Cegah kenaikan ceiling pada turn ketika mahasiswa meminta jawaban langsung.'
  },
  {
    key: 'allowDirectSolution',
    label: 'Izinkan Pemberian Solusi Penuh',
    description: 'Aktifkan hanya untuk kondisi baseline/control tanpa pembatasan hint.'
  },
  {
    key: 'isActive',
    label: 'Status Policy Aktif',
    description: 'Jadikan versi ini tersedia untuk di-bind pada konfigurasi eksperimen.'
  }
]

export function PolicyEditorFields({
  values,
  isFrozen,
  fieldErrors,
  onChange
}: {
  values: PolicyFormValues
  isFrozen: boolean
  fieldErrors: Record<string, string>
  onChange: <K extends keyof PolicyFormValues>(key: K, value: PolicyFormValues[K]) => void
}) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Identitas &amp; Batas Level Policy</CardTitle>
          <CardDescription>
            Tentukan versi policy, rentang ceiling, dan batas lonjakan level per giliran.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field data-invalid={Boolean(fieldErrors.version) || undefined}>
            <FieldLabel htmlFor="policy-version">Versi Policy</FieldLabel>
            <Input
              id="policy-version"
              name="version"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: hc-v1…"
              className="font-mono"
              readOnly={isFrozen}
              value={values.version}
              onChange={(event) => onChange('version', event.target.value)}
              aria-invalid={Boolean(fieldErrors.version)}
            />
            {fieldErrors.version ? <FieldError>{fieldErrors.version}</FieldError> : null}
          </Field>

          <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
            <FieldLabel htmlFor="policy-name">Nama Policy</FieldLabel>
            <Input
              id="policy-name"
              name="name"
              autoComplete="off"
              placeholder="Contoh: Kebijakan Default HC0-HC3…"
              readOnly={isFrozen}
              value={values.name}
              onChange={(event) => onChange('name', event.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name ? <FieldError>{fieldErrors.name}</FieldError> : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="policy-min-ceiling">Ceiling Minimum</FieldLabel>
            <Select
              name="minCeiling"
              items={CEILING_ITEMS}
              disabled={isFrozen}
              value={values.minCeiling}
              onValueChange={(value) => onChange('minCeiling', (value as HintCeiling) ?? 'HC0')}
            >
              <SelectTrigger id="policy-min-ceiling">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CEILING_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field>
            <FieldLabel htmlFor="policy-max-ceiling">Ceiling Maksimum</FieldLabel>
            <Select
              name="maxCeiling"
              items={CEILING_ITEMS}
              disabled={isFrozen}
              value={values.maxCeiling}
              onValueChange={(value) => onChange('maxCeiling', (value as HintCeiling) ?? 'HC3')}
            >
              <SelectTrigger id="policy-max-ceiling">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {CEILING_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field className="md:col-span-2">
            <FieldLabel htmlFor="policy-step-jump">Batas Lonjakan per Giliran</FieldLabel>
            <Select
              name="maxStepJumpPerTurn"
              items={STEP_JUMP_ITEMS}
              disabled={isFrozen}
              value={values.maxStepJumpPerTurn}
              onValueChange={(value) => onChange('maxStepJumpPerTurn', value ?? 'none')}
            >
              <SelectTrigger id="policy-step-jump">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {STEP_JUMP_ITEMS.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Aturan Deterministik &amp; Penjaga Integritas</CardTitle>
          <CardDescription>
            Konfigurasi aturan prasyarat bukti serta proteksi anti-pencarian-solusi-instan.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {TOGGLE_RULES.map((rule) => (
            <Field key={rule.key} orientation="horizontal">
              <FieldContent>
                <FieldLabel htmlFor={`policy-rule-${rule.key}`}>{rule.label}</FieldLabel>
                <FieldDescription>{rule.description}</FieldDescription>
              </FieldContent>
              <Switch
                id={`policy-rule-${rule.key}`}
                disabled={isFrozen}
                checked={values[rule.key]}
                onCheckedChange={(checked) => onChange(rule.key, checked)}
              />
            </Field>
          ))}
        </CardContent>
      </Card>
    </>
  )
}
