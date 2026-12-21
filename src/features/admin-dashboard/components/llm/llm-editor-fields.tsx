'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { LlmSamplingFields } from './llm-sampling-fields'

export function LlmEditorFields({
  name,
  setName,
  version,
  setVersion,
  modelId,
  setModelId,
  apiKeyEnvKey,
  setApiKeyEnvKey,
  temperature,
  setTemperature,
  topP,
  setTopP,
  maxOutputTokens,
  setMaxOutputTokens,
  timeoutMs,
  setTimeoutMs,
  maxConcurrency,
  setMaxConcurrency,
  priority,
  setPriority,
  thinkingLevel,
  setThinkingLevel,
  thinkingBudget,
  setThinkingBudget,
  structuredOutputs,
  setStructuredOutputs,
  isActive,
  setIsActive,
  isFrozen,
  fieldErrors
}: {
  name: string
  setName: (v: string) => void
  version: string
  setVersion: (v: string) => void
  modelId: string
  setModelId: (v: string) => void
  apiKeyEnvKey: string
  setApiKeyEnvKey: (v: string) => void
  temperature: string
  setTemperature: (v: string) => void
  topP: string
  setTopP: (v: string) => void
  maxOutputTokens: string
  setMaxOutputTokens: (v: string) => void
  timeoutMs: string
  setTimeoutMs: (v: string) => void
  maxConcurrency: string
  setMaxConcurrency: (v: string) => void
  priority: string
  setPriority: (v: string) => void
  thinkingLevel: string
  setThinkingLevel: (v: string) => void
  thinkingBudget: string
  setThinkingBudget: (v: string) => void
  structuredOutputs: boolean
  setStructuredOutputs: (v: boolean) => void
  isActive: boolean
  setIsActive: (v: boolean) => void
  isFrozen: boolean
  fieldErrors: Record<string, string>
}) {
  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Identitas &amp; Kredensial Model</CardTitle>
          <CardDescription>
            Nama, ID model Gemini, dan nama variabel environment API Key.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <Field data-invalid={Boolean(fieldErrors.name) || undefined}>
            <FieldLabel htmlFor="llm-name">Nama Konfigurasi</FieldLabel>
            <Input
              id="llm-name"
              name="name"
              autoComplete="off"
              placeholder="Contoh: Gemini Flash Stabil…"
              readOnly={isFrozen}
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(fieldErrors.name)}
            />
            {fieldErrors.name ? <FieldError>{fieldErrors.name}</FieldError> : null}
          </Field>
          <Field data-invalid={Boolean(fieldErrors.version) || undefined}>
            <FieldLabel htmlFor="llm-version">Versi</FieldLabel>
            <Input
              id="llm-version"
              name="version"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: llm-v1…"
              className="font-mono"
              readOnly={isFrozen}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              aria-invalid={Boolean(fieldErrors.version)}
            />
            {fieldErrors.version ? <FieldError>{fieldErrors.version}</FieldError> : null}
          </Field>
          <Field data-invalid={Boolean(fieldErrors.modelId) || undefined}>
            <FieldLabel htmlFor="llm-model-id">Gemini Model ID</FieldLabel>
            <Input
              id="llm-model-id"
              name="modelId"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: gemini-2.5-flash…"
              className="font-mono"
              readOnly={isFrozen}
              value={modelId}
              onChange={(e) => setModelId(e.target.value)}
              aria-invalid={Boolean(fieldErrors.modelId)}
            />
            {fieldErrors.modelId ? <FieldError>{fieldErrors.modelId}</FieldError> : null}
          </Field>
          <Field data-invalid={Boolean(fieldErrors.apiKeyEnvKey) || undefined}>
            <FieldLabel htmlFor="llm-env-key">Nama Env API Key</FieldLabel>
            <Input
              id="llm-env-key"
              name="apiKeyEnvKey"
              autoComplete="off"
              spellCheck={false}
              translate="no"
              placeholder="Contoh: GEMINI_API_KEY…"
              className="font-mono uppercase"
              readOnly={isFrozen}
              value={apiKeyEnvKey}
              onChange={(e) => setApiKeyEnvKey(e.target.value)}
              aria-invalid={Boolean(fieldErrors.apiKeyEnvKey)}
            />
            <FieldDescription>Contoh: GEMINI_API_KEY atau GEMINI_API_KEY_ALT</FieldDescription>
            {fieldErrors.apiKeyEnvKey ? <FieldError>{fieldErrors.apiKeyEnvKey}</FieldError> : null}
          </Field>
        </CardContent>
      </Card>

      <LlmSamplingFields
        temperature={temperature}
        setTemperature={setTemperature}
        topP={topP}
        setTopP={setTopP}
        maxOutputTokens={maxOutputTokens}
        setMaxOutputTokens={setMaxOutputTokens}
        timeoutMs={timeoutMs}
        setTimeoutMs={setTimeoutMs}
        maxConcurrency={maxConcurrency}
        setMaxConcurrency={setMaxConcurrency}
        priority={priority}
        setPriority={setPriority}
        thinkingLevel={thinkingLevel}
        setThinkingLevel={setThinkingLevel}
        thinkingBudget={thinkingBudget}
        setThinkingBudget={setThinkingBudget}
        structuredOutputs={structuredOutputs}
        setStructuredOutputs={setStructuredOutputs}
        isActive={isActive}
        setIsActive={setIsActive}
        isFrozen={isFrozen}
      />
    </>
  )
}
