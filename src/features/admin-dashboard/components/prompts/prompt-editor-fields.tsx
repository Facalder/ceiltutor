'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { InlineCode } from '@/components/ui/pre'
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
import { PROMPT_PLACEHOLDER_POLICY_DIRECTIVE } from '@/shared/prompts'

export function PromptEditorFields({
  version,
  setVersion,
  defaultLlmConfigId,
  setDefaultLlmConfigId,
  llmItems,
  stage1SystemPrompt,
  setStage1SystemPrompt,
  stage2TreatmentPrompt,
  setStage2TreatmentPrompt,
  controlSystemPrompt,
  setControlSystemPrompt,
  isActive,
  setIsActive,
  isFrozen,
  fieldErrors
}: {
  version: string
  setVersion: (v: string) => void
  defaultLlmConfigId: string
  setDefaultLlmConfigId: (v: string) => void
  llmItems: Array<{ value: string; label: string }>
  stage1SystemPrompt: string
  setStage1SystemPrompt: (v: string) => void
  stage2TreatmentPrompt: string
  setStage2TreatmentPrompt: (v: string) => void
  controlSystemPrompt: string
  setControlSystemPrompt: (v: string) => void
  isActive: boolean
  setIsActive: (v: boolean) => void
  isFrozen: boolean
  fieldErrors: Record<string, string>
}) {
  const hasDirectivePlaceholder = stage2TreatmentPrompt.includes(
    PROMPT_PLACEHOLDER_POLICY_DIRECTIVE
  )

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Versi &amp; Pengikatan Model Default</CardTitle>
          <CardDescription>
            Pengaturan versi prompt serta konfigurasi LLM pendamping.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <Field data-invalid={Boolean(fieldErrors.version) || undefined}>
            <FieldLabel htmlFor="prompt-version">Versi Prompt</FieldLabel>
            <Input
              id="prompt-version"
              name="version"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: prompt-v1…"
              className="font-mono"
              readOnly={isFrozen}
              value={version}
              onChange={(event) => setVersion(event.target.value)}
              aria-invalid={Boolean(fieldErrors.version)}
            />
            {fieldErrors.version ? <FieldError>{fieldErrors.version}</FieldError> : null}
          </Field>

          <Field>
            <FieldLabel htmlFor="prompt-llm">Model LLM Default</FieldLabel>
            <Select
              name="defaultLlmConfigId"
              items={llmItems}
              disabled={isFrozen}
              value={defaultLlmConfigId}
              onValueChange={(value) => setDefaultLlmConfigId(value ?? 'none')}
            >
              <SelectTrigger id="prompt-llm">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {llmItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </Field>

          <Field orientation="horizontal" className="self-end">
            <FieldLabel htmlFor="prompt-active">Status Aktif</FieldLabel>
            <Switch
              id="prompt-active"
              disabled={isFrozen}
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Template Sistem Prompt</CardTitle>
          <CardDescription>
            Stage 2 Treatment Prompt wajib memuat placeholder{' '}
            <InlineCode>{PROMPT_PLACEHOLDER_POLICY_DIRECTIVE}</InlineCode>.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <Field data-invalid={Boolean(fieldErrors.stage1SystemPrompt) || undefined}>
            <FieldLabel htmlFor="prompt-stage1">
              Stage 1 System Prompt (Evidence Extractor)
            </FieldLabel>
            <Textarea
              id="prompt-stage1"
              name="stage1SystemPrompt"
              autoComplete="off"
              spellCheck={false}
              placeholder="Tuliskan instruksi ekstraksi bukti debugging JSON…"
              rows={7}
              className="font-mono"
              readOnly={isFrozen}
              value={stage1SystemPrompt}
              onChange={(event) => setStage1SystemPrompt(event.target.value)}
              aria-invalid={Boolean(fieldErrors.stage1SystemPrompt)}
            />
            {fieldErrors.stage1SystemPrompt ? (
              <FieldError>{fieldErrors.stage1SystemPrompt}</FieldError>
            ) : null}
          </Field>

          <Field
            data-invalid={
              Boolean(fieldErrors.stage2TreatmentPrompt) || !hasDirectivePlaceholder || undefined
            }
          >
            <FieldLabel htmlFor="prompt-stage2">Stage 2 Treatment Prompt</FieldLabel>
            <Textarea
              id="prompt-stage2"
              name="stage2TreatmentPrompt"
              autoComplete="off"
              spellCheck={false}
              placeholder="Tuliskan instruksi tutor treatment beserta placeholder direktif policy…"
              rows={9}
              className="font-mono"
              readOnly={isFrozen}
              value={stage2TreatmentPrompt}
              onChange={(event) => setStage2TreatmentPrompt(event.target.value)}
              aria-invalid={Boolean(fieldErrors.stage2TreatmentPrompt) || !hasDirectivePlaceholder}
            />
            <FieldDescription>
              {hasDirectivePlaceholder
                ? `Placeholder ${PROMPT_PLACEHOLDER_POLICY_DIRECTIVE} terdeteksi.`
                : `Peringatan: wajib menyertakan ${PROMPT_PLACEHOLDER_POLICY_DIRECTIVE}.`}
            </FieldDescription>
            {fieldErrors.stage2TreatmentPrompt ? (
              <FieldError>{fieldErrors.stage2TreatmentPrompt}</FieldError>
            ) : null}
          </Field>

          <Field data-invalid={Boolean(fieldErrors.controlSystemPrompt) || undefined}>
            <FieldLabel htmlFor="prompt-control">Control System Prompt (Baseline)</FieldLabel>
            <Textarea
              id="prompt-control"
              name="controlSystemPrompt"
              autoComplete="off"
              spellCheck={false}
              placeholder="Tuliskan instruksi tutor baseline control…"
              rows={7}
              className="font-mono"
              readOnly={isFrozen}
              value={controlSystemPrompt}
              onChange={(event) => setControlSystemPrompt(event.target.value)}
              aria-invalid={Boolean(fieldErrors.controlSystemPrompt)}
            />
            {fieldErrors.controlSystemPrompt ? (
              <FieldError>{fieldErrors.controlSystemPrompt}</FieldError>
            ) : null}
          </Field>
        </CardContent>
      </Card>
    </>
  )
}
