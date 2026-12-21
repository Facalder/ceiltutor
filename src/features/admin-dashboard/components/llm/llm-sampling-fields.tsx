'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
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
import { LLM_THINKING_LEVELS } from '@/shared/llm'

const THINKING_ITEMS = [
  { value: 'none', label: 'Default Model (Tidak Diatur)' },
  ...LLM_THINKING_LEVELS.map((level) => ({ value: level, label: level }))
]

export function LlmSamplingFields({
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
  isFrozen
}: {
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
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sampling, Timeout &amp; Thinking Params</CardTitle>
        <CardDescription>Atur parameter kestabilan inferensi dan kuota konkurensi.</CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field>
          <FieldLabel htmlFor="llm-temp">Temperature (0-1)</FieldLabel>
          <Input
            id="llm-temp"
            name="temperature"
            type="number"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Contoh: 0.2…"
            step="0.05"
            readOnly={isFrozen}
            value={temperature}
            onChange={(e) => setTemperature(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-topp">Top P (0.01-1)</FieldLabel>
          <Input
            id="llm-topp"
            name="topP"
            type="number"
            inputMode="decimal"
            autoComplete="off"
            placeholder="Contoh: 0.95…"
            step="0.05"
            readOnly={isFrozen}
            value={topP}
            onChange={(e) => setTopP(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-max-tokens">Max Output Tokens</FieldLabel>
          <Input
            id="llm-max-tokens"
            name="maxOutputTokens"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Contoh: 1024…"
            readOnly={isFrozen}
            value={maxOutputTokens}
            onChange={(e) => setMaxOutputTokens(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-timeout">Timeout (ms)</FieldLabel>
          <Input
            id="llm-timeout"
            name="timeoutMs"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Contoh: 25000…"
            readOnly={isFrozen}
            value={timeoutMs}
            onChange={(e) => setTimeoutMs(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-concurrency">Max Concurrency</FieldLabel>
          <Input
            id="llm-concurrency"
            name="maxConcurrency"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Contoh: 8…"
            readOnly={isFrozen}
            value={maxConcurrency}
            onChange={(e) => setMaxConcurrency(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-priority">Priority (0-1000)</FieldLabel>
          <Input
            id="llm-priority"
            name="priority"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Contoh: 100…"
            readOnly={isFrozen}
            value={priority}
            onChange={(e) => setPriority(e.target.value)}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-thinking-level">Thinking Level</FieldLabel>
          <Select
            name="thinkingLevel"
            items={THINKING_ITEMS}
            disabled={isFrozen}
            value={thinkingLevel}
            onValueChange={(value) => setThinkingLevel(value ?? 'none')}
          >
            <SelectTrigger id="llm-thinking-level">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {THINKING_ITEMS.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor="llm-thinking-budget">Thinking Budget (Opsional)</FieldLabel>
          <Input
            id="llm-thinking-budget"
            name="thinkingBudget"
            type="number"
            inputMode="numeric"
            autoComplete="off"
            placeholder="Kosongkan untuk default model…"
            readOnly={isFrozen}
            value={thinkingBudget}
            onChange={(e) => setThinkingBudget(e.target.value)}
          />
        </Field>
        <div className="flex flex-col justify-end gap-3">
          <Field orientation="horizontal">
            <FieldLabel htmlFor="llm-structured">Structured Outputs</FieldLabel>
            <Switch
              id="llm-structured"
              name="structuredOutputs"
              disabled={isFrozen}
              checked={structuredOutputs}
              onCheckedChange={setStructuredOutputs}
            />
          </Field>
          <Field orientation="horizontal">
            <FieldLabel htmlFor="llm-active">Status Aktif</FieldLabel>
            <Switch
              id="llm-active"
              name="isActive"
              disabled={isFrozen}
              checked={isActive}
              onCheckedChange={setIsActive}
            />
          </Field>
        </div>
      </CardContent>
    </Card>
  )
}
