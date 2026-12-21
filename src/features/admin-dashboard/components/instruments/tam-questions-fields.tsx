'use client'

import { PlusCircleIcon, TrashIcon } from '@phosphor-icons/react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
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
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { TAM_CONSTRUCTS } from '@/shared/constants'
import type { TamConstruct } from '../../types'
import type { TamQuestionFormItem } from './instruments-ui.types'

const CONSTRUCT_ITEMS = TAM_CONSTRUCTS.map((construct) => ({
  value: construct,
  label: construct === 'PU' ? 'PU - Perceived Usefulness' : 'PEOU - Perceived Ease of Use'
}))

export function TamQuestionsFields({
  questions,
  readOnly,
  errorText,
  onChange
}: {
  questions: TamQuestionFormItem[]
  readOnly: boolean
  errorText?: string
  onChange: (next: TamQuestionFormItem[]) => void
}) {
  const handleAdd = () => {
    if (questions.length >= 40 || readOnly) {
      return
    }
    const nextOrder = questions.length + 1
    onChange([
      ...questions,
      {
        construct: 'PU',
        itemCode: `PU${nextOrder}`,
        promptText: '',
        displayOrder: nextOrder,
        isRequired: true
      }
    ])
  }

  const handleRemove = (index: number) => {
    if (questions.length <= 1 || readOnly) {
      return
    }
    onChange(questions.filter((_, idx) => idx !== index))
  }

  const handleUpdate = <K extends keyof TamQuestionFormItem>(
    index: number,
    key: K,
    value: TamQuestionFormItem[K]
  ) => {
    onChange(questions.map((item, idx) => (idx === index ? { ...item, [key]: value } : item)))
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Daftar Butir Pernyataan TAM ({questions.length})</CardTitle>
            <CardDescription>
              Setiap butir memiliki kode unik huruf kapital, konstruk PU/PEOU, dan urutan tampil.
            </CardDescription>
          </div>
          {!readOnly ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={questions.length >= 40}
              onClick={handleAdd}
            >
              <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
              Tambah Butir
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {errorText ? <FieldError>{errorText}</FieldError> : null}

        {questions.map((item, index) => (
          <div key={`tam-q-${index}`} className="flex flex-col gap-3 rounded-xl bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="type-code font-semibold text-foreground">Butir #{index + 1}</span>
              {!readOnly && questions.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemove(index)}
                  aria-label={`Hapus butir ${index + 1}`}
                >
                  <TrashIcon className="text-destructive" aria-hidden="true" />
                </Button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
              <Field>
                <FieldLabel htmlFor={`tam-construct-${index}`}>Konstruk</FieldLabel>
                <Select
                  name={`items[${index}].construct`}
                  items={CONSTRUCT_ITEMS}
                  disabled={readOnly}
                  value={item.construct}
                  onValueChange={(value) =>
                    handleUpdate(index, 'construct', (value as TamConstruct) ?? 'PU')
                  }
                >
                  <SelectTrigger id={`tam-construct-${index}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      {CONSTRUCT_ITEMS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </Field>

              <Field>
                <FieldLabel htmlFor={`tam-code-${index}`}>Kode Butir</FieldLabel>
                <Input
                  id={`tam-code-${index}`}
                  name={`items[${index}].itemCode`}
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  placeholder="Contoh: PU1…"
                  className="font-mono uppercase"
                  readOnly={readOnly}
                  value={item.itemCode}
                  onChange={(e) => handleUpdate(index, 'itemCode', e.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor={`tam-order-${index}`}>Urutan</FieldLabel>
                <Input
                  id={`tam-order-${index}`}
                  name={`items[${index}].displayOrder`}
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Contoh: 1…"
                  min={1}
                  max={100}
                  readOnly={readOnly}
                  value={item.displayOrder}
                  onChange={(e) =>
                    handleUpdate(index, 'displayOrder', Math.max(1, Number(e.target.value) || 1))
                  }
                />
              </Field>

              <Field orientation="horizontal" className="self-end">
                <FieldLabel htmlFor={`tam-required-${index}`}>Wajib Diisi</FieldLabel>
                <Switch
                  id={`tam-required-${index}`}
                  name={`items[${index}].isRequired`}
                  disabled={readOnly}
                  checked={item.isRequired}
                  onCheckedChange={(v) => handleUpdate(index, 'isRequired', v)}
                />
              </Field>
            </div>

            <Field>
              <FieldLabel htmlFor={`tam-text-${index}`}>Teks Pernyataan</FieldLabel>
              <Textarea
                id={`tam-text-${index}`}
                name={`items[${index}].promptText`}
                autoComplete="off"
                placeholder="Tuliskan pernyataan butir kuesioner…"
                rows={2}
                readOnly={readOnly}
                value={item.promptText}
                onChange={(e) => handleUpdate(index, 'promptText', e.target.value)}
              />
            </Field>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

export function TamPreviewList({ questions }: { questions: TamQuestionFormItem[] }) {
  return (
    <div className="flex flex-col gap-3">
      {questions.map((question, index) => (
        <div
          key={question.itemCode || index}
          className="flex flex-col gap-1.5 rounded-xl bg-surface p-4"
        >
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="font-mono" translate="no">
              {question.itemCode || `ITEM_${index + 1}`}
            </Badge>
            <Badge variant="secondary">{question.construct}</Badge>
          </div>
          <p className="type-body-sm text-foreground">
            {question.promptText.trim() || 'Teks pernyataan belum diisi.'}
          </p>
        </div>
      ))}
    </div>
  )
}
