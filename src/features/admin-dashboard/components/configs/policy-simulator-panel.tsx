'use client'

import * as React from 'react'
import { PlayIcon } from '@phosphor-icons/react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldLabel } from '@/components/ui/field'
import { Form } from '@/components/ui/form'
import { Input } from '@/components/ui/input'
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
import { normalizeApiError } from '@/shared/api-error'
import { HINT_CEILINGS } from '@/shared/constants'
import { usePolicyConfigsQuery, useSimulatePolicyMutation } from '../../hooks/use-admin-configs'
import type { ExperimentGroup, HintCeiling, PolicySimulationResultDto } from '../../types'
import { PolicySimulationResultCard } from './policy-simulation-result-card'

const CONDITION_ITEMS = [
  { value: 'treatment', label: 'Treatment (HC0-HC3)' },
  { value: 'control', label: 'Control' },
  { value: 'pilot', label: 'Pilot' }
]

const CEILING_ITEMS = [
  { value: 'null', label: 'Belum ada (null)' },
  ...HINT_CEILINGS.map((c) => ({ value: c, label: c }))
]

export function PolicySimulatorPanel() {
  const policiesQuery = usePolicyConfigsQuery({ page: 1, limit: 50 })
  const simulateMutation = useSimulatePolicyMutation()

  const policies = policiesQuery.data?.items
  const policyItems = React.useMemo(
    () => [
      { value: 'active', label: 'Gunakan Policy Aktif Bawaan' },
      ...(policies ?? []).map((policy) => ({
        value: policy.id,
        label: `${policy.version} - ${policy.name}`
      }))
    ],
    [policies]
  )

  const [policyId, setPolicyId] = React.useState('active')
  const [condition, setCondition] = React.useState<ExperimentGroup>('treatment')
  const [turnIndex, setTurnIndex] = React.useState('1')
  const [previousCeiling, setPreviousCeiling] = React.useState('HC0')
  const [hasSymptom, setHasSymptom] = React.useState(true)
  const [hasExpectedOutput, setHasExpectedOutput] = React.useState(false)
  const [hasActualOutput, setHasActualOutput] = React.useState(false)
  const [hasTracingResult, setHasTracingResult] = React.useState(false)
  const [hasHypothesis, setHasHypothesis] = React.useState(false)
  const [observedCodeArea, setObservedCodeArea] = React.useState('')
  const [isDirectAttempt, setIsDirectAttempt] = React.useState(false)
  const [result, setResult] = React.useState<PolicySimulationResultDto | null>(null)
  const [simError, setSimError] = React.useState<string | null>(null)

  const handleSimulate = async (event: React.FormEvent) => {
    event.preventDefault()
    setSimError(null)
    try {
      const response = await simulateMutation.mutateAsync({
        policyConfigId: policyId === 'active' ? undefined : policyId,
        condition,
        turnIndex: Math.max(1, Number(turnIndex) || 1),
        previousCeiling: previousCeiling === 'null' ? null : (previousCeiling as HintCeiling),
        extractedEvidence: {
          hasSymptom,
          hasExpectedOutput,
          hasActualOutput,
          hasTracingResult,
          hasHypothesis,
          observedCodeArea: observedCodeArea.trim() || null
        },
        isDirectSolutionAttempt: isDirectAttempt
      })
      setResult(response)
    } catch (error) {
      setSimError(normalizeApiError(error).message)
    }
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Simulator Engine Policy (Dry-Run)</CardTitle>
          <CardDescription>
            Uji keputusan ceiling deterministik terhadap kombinasi bukti proses mahasiswa tanpa
            memanggil LLM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form onSubmit={(event) => void handleSimulate(event)}>
            {simError ? (
              <Alert variant="destructive">
                <AlertDescription>{simError}</AlertDescription>
              </Alert>
            ) : null}

            <Field>
              <FieldLabel htmlFor="sim-policy">Versi Policy</FieldLabel>
              <Select
                name="policyConfigId"
                items={policyItems}
                value={policyId}
                onValueChange={(value) => setPolicyId(value ?? 'active')}
              >
                <SelectTrigger id="sim-policy">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectGroup>
                    {policyItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </Field>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Field>
                <FieldLabel htmlFor="sim-condition">Kondisi</FieldLabel>
                <Select
                  name="condition"
                  items={CONDITION_ITEMS}
                  value={condition}
                  onValueChange={(value) => setCondition((value as ExperimentGroup) ?? 'treatment')}
                >
                  <SelectTrigger id="sim-condition">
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
                <FieldLabel htmlFor="sim-turn">Turn Ke</FieldLabel>
                <Input
                  id="sim-turn"
                  name="turnIndex"
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="Contoh: 1…"
                  min={1}
                  value={turnIndex}
                  onChange={(event) => setTurnIndex(event.target.value)}
                />
              </Field>

              <Field>
                <FieldLabel htmlFor="sim-prev-ceiling">Ceiling Sebelumnya</FieldLabel>
                <Select
                  name="previousCeiling"
                  items={CEILING_ITEMS}
                  value={previousCeiling}
                  onValueChange={(value) => setPreviousCeiling(value ?? 'HC0')}
                >
                  <SelectTrigger id="sim-prev-ceiling">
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
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  id: 'sim-has-symptom',
                  label: 'Has Symptom',
                  checked: hasSymptom,
                  onChange: setHasSymptom
                },
                {
                  id: 'sim-has-expected',
                  label: 'Has Expected Output',
                  checked: hasExpectedOutput,
                  onChange: setHasExpectedOutput
                },
                {
                  id: 'sim-has-actual',
                  label: 'Has Actual Output',
                  checked: hasActualOutput,
                  onChange: setHasActualOutput
                },
                {
                  id: 'sim-has-tracing',
                  label: 'Has Tracing Result',
                  checked: hasTracingResult,
                  onChange: setHasTracingResult
                },
                {
                  id: 'sim-has-hypothesis',
                  label: 'Has Hypothesis',
                  checked: hasHypothesis,
                  onChange: setHasHypothesis
                },
                {
                  id: 'sim-direct-attempt',
                  label: 'Direct Solution Attempt',
                  checked: isDirectAttempt,
                  onChange: setIsDirectAttempt
                }
              ].map((toggle) => (
                <Field key={toggle.id} orientation="horizontal">
                  <FieldLabel htmlFor={toggle.id}>{toggle.label}</FieldLabel>
                  <Switch
                    id={toggle.id}
                    checked={toggle.checked}
                    onCheckedChange={toggle.onChange}
                  />
                </Field>
              ))}
            </div>

            <Field>
              <FieldLabel htmlFor="sim-code-area">Area Kode Teramati (Opsional)</FieldLabel>
              <Input
                id="sim-code-area"
                name="observedCodeArea"
                autoComplete="off"
                spellCheck={false}
                placeholder="Misal: loop for di fungsi sumArray baris 14…"
                value={observedCodeArea}
                onChange={(event) => setObservedCodeArea(event.target.value)}
              />
            </Field>

            <Button type="submit" disabled={simulateMutation.isPending}>
              {simulateMutation.isPending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <PlayIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Jalankan Simulasi Policy
            </Button>
          </Form>
        </CardContent>
      </Card>

      <PolicySimulationResultCard result={result} />
    </div>
  )
}
