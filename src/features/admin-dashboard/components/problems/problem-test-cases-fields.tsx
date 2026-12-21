'use client'

import { PlusCircleIcon, TrashIcon } from '@phosphor-icons/react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'
import type { ProblemTestCaseInput } from '../../types'

export function ProblemTestCasesFields({
  testCases,
  readOnly,
  errorText,
  onChange
}: {
  testCases: ProblemTestCaseInput[]
  readOnly: boolean
  errorText?: string
  onChange: (next: ProblemTestCaseInput[]) => void
}) {
  const handleAdd = () => {
    if (testCases.length >= 20 || readOnly) {
      return
    }
    onChange([...testCases, { input: '', expectedOutput: '', actualOutput: '' }])
  }

  const handleRemove = (index: number) => {
    if (testCases.length <= 1 || readOnly) {
      return
    }
    onChange(testCases.filter((_, itemIndex) => itemIndex !== index))
  }

  const handleFieldChange = (index: number, key: keyof ProblemTestCaseInput, value: string) => {
    const updated = testCases.map((item, itemIndex) =>
      itemIndex === index ? { ...item, [key]: value } : item
    )
    onChange(updated)
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Kasus Uji &amp; Output Kegagalan</CardTitle>
            <CardDescription>
              Sertakan input uji, expected output, serta actual output bug saat ini (1-20 kasus).
            </CardDescription>
          </div>
          {!readOnly ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={testCases.length >= 20}
              onClick={handleAdd}
            >
              <PlusCircleIcon data-icon="inline-start" aria-hidden="true" />
              Tambah Kasus Uji
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="flex flex-col gap-4">
        {errorText ? <FieldError>{errorText}</FieldError> : null}

        {testCases.map((testCase, index) => (
          <div key={`tc-${index}`} className="flex flex-col gap-3 rounded-xl bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="type-code font-semibold text-foreground">
                Kasus Uji #{index + 1}
              </span>
              {!readOnly && testCases.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemove(index)}
                  aria-label={`Hapus kasus uji ${index + 1}`}
                >
                  <TrashIcon className="text-destructive" aria-hidden="true" />
                </Button>
              ) : null}
            </div>

            <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
              <Field>
                <FieldLabel htmlFor={`tc-input-${index}`}>Input</FieldLabel>
                <Textarea
                  id={`tc-input-${index}`}
                  name={`testCases[${index}].input`}
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  placeholder="Contoh: [1, 2, 3]…"
                  rows={2}
                  className="font-mono"
                  readOnly={readOnly}
                  value={testCase.input}
                  onChange={(event) => handleFieldChange(index, 'input', event.target.value)}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`tc-expected-${index}`}>Expected Output</FieldLabel>
                <Textarea
                  id={`tc-expected-${index}`}
                  name={`testCases[${index}].expectedOutput`}
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  placeholder="Contoh: 6…"
                  rows={2}
                  className="font-mono"
                  readOnly={readOnly}
                  value={testCase.expectedOutput}
                  onChange={(event) =>
                    handleFieldChange(index, 'expectedOutput', event.target.value)
                  }
                />
              </Field>
              <Field>
                <FieldLabel htmlFor={`tc-actual-${index}`}>Actual Output (Buggy)</FieldLabel>
                <Textarea
                  id={`tc-actual-${index}`}
                  name={`testCases[${index}].actualOutput`}
                  autoComplete="off"
                  spellCheck={false}
                  translate="no"
                  placeholder="Contoh: panic: index out of range…"
                  rows={2}
                  className="font-mono"
                  readOnly={readOnly}
                  value={testCase.actualOutput}
                  onChange={(event) => handleFieldChange(index, 'actualOutput', event.target.value)}
                />
              </Field>
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
