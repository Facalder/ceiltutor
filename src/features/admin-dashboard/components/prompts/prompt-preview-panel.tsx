'use client'

import * as React from 'react'
import { PlayIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Pre } from '@/components/ui/pre'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { normalizeApiError } from '@/shared/api-error'
import { HINT_CEILINGS } from '@/shared/constants'
import { usePreviewPromptAssemblyMutation } from '../../hooks/use-admin-prompts-llm'
import type {
  AssembledPromptPreviewDto,
  ExperimentGroup,
  HintCeiling,
  ProgrammingLanguage
} from '../../types'

const CONDITION_ITEMS = [
  { value: 'treatment', label: 'Treatment (HC0-HC3)' },
  { value: 'control', label: 'Control' }
]

const CEILING_ITEMS = HINT_CEILINGS.map((c) => ({ value: c, label: c }))

const LANGUAGE_ITEMS = [
  { value: 'go', label: 'Go' },
  { value: 'java', label: 'Java' }
]

export function PromptPreviewPanel({ promptId }: { promptId: string }) {
  const previewMutation = usePreviewPromptAssemblyMutation()
  const [condition, setCondition] = React.useState<ExperimentGroup>('treatment')
  const [lockedCeiling, setLockedCeiling] = React.useState<HintCeiling>('HC1')
  const [allowDirectSolution, setAllowDirectSolution] = React.useState(false)
  const [problemLanguage, setProblemLanguage] = React.useState<ProgrammingLanguage>('go')
  const [problemTitle, setProblemTitle] = React.useState('Contoh Soal Debugging Loop')
  const [problemDescription, setProblemDescription] = React.useState(
    'Periksa perulangan penjumlahan array yang berhenti terlalu awal.'
  )
  const [starterCode, setStarterCode] = React.useState(
    'package main\nfunc sum(nums []int) int { total := 0; for i := 1; i < len(nums); i++ { total += nums[i] }; return total }'
  )
  const [preview, setPreview] = React.useState<AssembledPromptPreviewDto | null>(null)
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null)

  const handleRunPreview = async () => {
    setErrorMessage(null)
    try {
      const response = await previewMutation.mutateAsync({
        promptId,
        input: {
          condition,
          lockedCeiling,
          allowDirectSolution,
          problemLanguage,
          problemTitle,
          problemDescription,
          starterCode
        }
      })
      setPreview(response)
    } catch (error) {
      setErrorMessage(normalizeApiError(error).message)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pratinjau Perakitan Prompt Server</CardTitle>
        <CardDescription>
          Simulasikan instruksi sistem akhir yang diterima model Gemini sesuai kondisi dan ceiling.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {errorMessage ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field>
            <FieldLabel htmlFor="prev-condition">Kondisi</FieldLabel>
            <Select
              name="previewCondition"
              items={CONDITION_ITEMS}
              value={condition}
              onValueChange={(value) => setCondition((value as ExperimentGroup) ?? 'treatment')}
            >
              <SelectTrigger id="prev-condition">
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

          <Field>
            <FieldLabel htmlFor="prev-ceiling">Ceiling Terkunci</FieldLabel>
            <Select
              name="previewLockedCeiling"
              items={CEILING_ITEMS}
              value={lockedCeiling}
              onValueChange={(value) => setLockedCeiling((value as HintCeiling) ?? 'HC1')}
            >
              <SelectTrigger id="prev-ceiling">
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
            <FieldLabel htmlFor="prev-language">Bahasa Soal</FieldLabel>
            <Select
              name="previewProblemLanguage"
              items={LANGUAGE_ITEMS}
              value={problemLanguage}
              onValueChange={(value) => setProblemLanguage((value as ProgrammingLanguage) ?? 'go')}
            >
              <SelectTrigger id="prev-language">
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
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="prev-title">Judul Soal Uji</FieldLabel>
            <Input
              id="prev-title"
              name="problemTitle"
              autoComplete="off"
              placeholder="Contoh: Soal Debugging Loop…"
              value={problemTitle}
              onChange={(event) => setProblemTitle(event.target.value)}
            />
          </Field>
          <Field orientation="horizontal" className="self-end">
            <FieldLabel htmlFor="prev-direct">Izinkan Solusi Penuh (Control)</FieldLabel>
            <Switch
              id="prev-direct"
              checked={allowDirectSolution}
              onCheckedChange={setAllowDirectSolution}
            />
          </Field>
        </div>

        <Field>
          <FieldLabel htmlFor="prev-description">Deskripsi Masalah Uji</FieldLabel>
          <Textarea
            id="prev-description"
            name="problemDescription"
            autoComplete="off"
            placeholder="Tuliskan ringkasan masalah uji…"
            rows={2}
            value={problemDescription}
            onChange={(event) => setProblemDescription(event.target.value)}
          />
        </Field>

        <Field>
          <FieldLabel htmlFor="prev-starter">Starter Code Uji</FieldLabel>
          <Textarea
            id="prev-starter"
            name="starterCode"
            autoComplete="off"
            spellCheck={false}
            translate="no"
            placeholder="Tempelkan cuplikan starter code Go atau Java…"
            rows={3}
            className="font-mono"
            value={starterCode}
            onChange={(event) => setStarterCode(event.target.value)}
          />
        </Field>

        <div className="flex justify-start">
          <Button
            type="button"
            variant="outline"
            disabled={previewMutation.isPending}
            onClick={() => void handleRunPreview()}
          >
            {previewMutation.isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <PlayIcon data-icon="inline-start" aria-hidden="true" />
            )}
            Bangun Pratinjau Prompt
          </Button>
        </div>

        {preview ? (
          <div className="flex flex-col gap-3">
            {preview.stage1SystemPrompt ? (
              <Pre
                title="Stage 1 System Prompt"
                wrap
                wrapToggle
                size="sm"
                contentClassName="max-h-48"
              >
                {preview.stage1SystemPrompt}
              </Pre>
            ) : null}
            <Pre
              title="Response System Prompt Final"
              wrap
              wrapToggle
              size="sm"
              contentClassName="max-h-72"
            >
              {preview.responseSystemPrompt}
            </Pre>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
