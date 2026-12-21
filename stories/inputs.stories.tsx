import * as React from 'react'
import type { Story } from '@ladle/react'
import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList
} from '@/components/ui/combobox'
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupClear,
  InputGroupInput
} from '@/components/ui/input-group'
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'

export default {
  title: 'UI / Kontrol Input'
}

const sessionItems = [
  { label: 'Pilih sesi praktikum…', value: null },
  { label: 'Pertemuan 1: Pointer & Nil Dereference (Go)', value: 'p1' },
  { label: 'Pertemuan 2: Off-by-One & Loop Guard (Java)', value: 'p2' },
  { label: 'Pertemuan 3: Race Condition Channel (Go)', value: 'p3' }
]

const conditionItems = [
  { label: 'Treatment (HC0 sampai HC3)', value: 'treatment' },
  { label: 'Control (Tanpa Ceiling)', value: 'control' },
  { label: 'Pilot Study', value: 'pilot' }
]

const problemOptions = ['Bug Binary Search', 'NullPointerException Handler', 'Deadlock Goroutine']

export const AllControls: Story = () => {
  const [pin, setPin] = React.useState('123456')
  const [maskedPin, setMaskedPin] = React.useState('482910')
  const [gateOpen, setGateOpen] = React.useState(true)
  const [agree, setAgree] = React.useState(false)
  const [ratingClass, setRatingClass] = React.useState('exact_match')
  const [threshold, setThreshold] = React.useState(5)

  return (
    <div className="max-w-xl">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="nim-input">NIM Mahasiswa</FieldLabel>
          <Input
            id="nim-input"
            placeholder="Contoh: 2201020045…"
            inputMode="numeric"
            spellCheck={false}
            translate="no"
          />
          <FieldDescription>Masukkan 10 digit NIM yang terdaftar pada sesi lab.</FieldDescription>
        </Field>

        <Field>
          <FieldLabel htmlFor="search-problem">Cari Soal Debugging</FieldLabel>
          <InputGroup>
            <InputGroupAddon align="inline-start">
              <MagnifyingGlassIcon aria-hidden="true" />
            </InputGroupAddon>
            <InputGroupInput id="search-problem" placeholder="Cari judul soal atau bahasa…" />
            <InputGroupAddon align="inline-end">
              <InputGroupClear aria-label="Bersihkan pencarian soal" />
            </InputGroupAddon>
          </InputGroup>
        </Field>

        <Field>
          <FieldLabel htmlFor="pin-otp">PIN 6 Digit</FieldLabel>
          <InputOTP id="pin-otp" maxLength={6} value={pin} onChange={setPin}>
            <InputOTPGroup>
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </Field>

        <Field>
          <FieldLabel htmlFor="pin-otp-masked">PIN 6 Digit Tersembunyi</FieldLabel>
          <InputOTP
            id="pin-otp-masked"
            maxLength={6}
            masked
            containerClassName="w-full"
            value={maskedPin}
            onChange={setMaskedPin}
          >
            <InputOTPGroup variant="separated">
              <InputOTPSlot index={0} />
              <InputOTPSlot index={1} />
              <InputOTPSlot index={2} />
              <InputOTPSlot index={3} />
              <InputOTPSlot index={4} />
              <InputOTPSlot index={5} />
            </InputOTPGroup>
          </InputOTP>
        </Field>

        <Field>
          <FieldLabel htmlFor="session-select">Paket Pertemuan</FieldLabel>
          <Select items={sessionItems}>
            <SelectTrigger id="session-select" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {sessionItems.map((item) => (
                  <SelectItem key={String(item.value)} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="narrow-condition-select">Kondisi Target (Trigger Sempit)</FieldLabel>
          <Select items={conditionItems} defaultValue="treatment">
            <SelectTrigger id="narrow-condition-select" className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {conditionItems.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>

        <Field>
          <FieldLabel htmlFor="problem-combo">Cari Soal dengan Combobox</FieldLabel>
          <Combobox items={problemOptions}>
            <ComboboxInput id="problem-combo" placeholder="Ketik nama soal…" showClear />
            <ComboboxContent>
              <ComboboxEmpty>Soal tidak ditemukan.</ComboboxEmpty>
              <ComboboxList>
                {(item: string) => (
                  <ComboboxItem key={item} value={item}>
                    {item}
                  </ComboboxItem>
                )}
              </ComboboxList>
            </ComboboxContent>
          </Combobox>
        </Field>

        <Field>
          <FieldLabel htmlFor="hypothesis-notes">Hipotesis Bug</FieldLabel>
          <Textarea
            id="hypothesis-notes"
            placeholder="Jelaskan bagian kode yang menurut Anda memicu kegagalan test case…"
          />
        </Field>

        <FieldSet>
          <FieldLegend variant="label">Klasifikasi Penilaian Rater</FieldLegend>
          <RadioGroup value={ratingClass} onValueChange={setRatingClass}>
            <div className="flex items-center gap-2.5">
              <RadioGroupItem value="over_hinting" id="r-over" />
              <Label htmlFor="r-over">Over-hinting</Label>
            </div>
            <div className="flex items-center gap-2.5">
              <RadioGroupItem value="exact_match" id="r-exact" />
              <Label htmlFor="r-exact">Exact match</Label>
            </div>
            <div className="flex items-center gap-2.5">
              <RadioGroupItem value="under_hinting" id="r-under" />
              <Label htmlFor="r-under">Under-hinting</Label>
            </div>
          </RadioGroup>
        </FieldSet>

        <Field orientation="horizontal">
          <Checkbox
            id="consent-check"
            checked={agree}
            onCheckedChange={(checked) => setAgree(checked)}
          />
          <FieldLabel htmlFor="consent-check">
            Saya menyetujui partisipasi riset dan pencatatan log sesi
          </FieldLabel>
        </Field>

        <Field orientation="horizontal" className="justify-between">
          <FieldLabel htmlFor="gate-switch">Gerbang Lab Terbuka</FieldLabel>
          <Switch id="gate-switch" checked={gateOpen} onCheckedChange={setGateOpen} />
        </Field>

        <Field>
          <div className="flex items-center justify-between">
            <FieldLabel>Batas Skor Likert ({threshold})</FieldLabel>
            <span className="type-meta text-muted-foreground tabular-nums">{threshold} / 7</span>
          </div>
          <Slider
            value={threshold}
            min={1}
            max={7}
            step={1}
            onValueChange={(next) => setThreshold(Array.isArray(next) ? (next[0] ?? 5) : next)}
          />
        </Field>
      </FieldGroup>
    </div>
  )
}
