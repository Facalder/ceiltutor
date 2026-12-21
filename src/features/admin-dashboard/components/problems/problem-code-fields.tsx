'use client'

import { CodeEditor } from '@/components/ui/code-editor'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import type { ProgrammingLanguage } from '../../types'

export interface ProblemCodeFieldsProps {
  language: ProgrammingLanguage
  isFrozen: boolean
  starterCode: string
  referenceSolution: string
  starterError?: string
  solutionError?: string
  onStarterCodeChange: (value: string) => void
  onReferenceSolutionChange: (value: string) => void
}

export function ProblemCodeFields({
  language,
  isFrozen,
  starterCode,
  referenceSolution,
  starterError,
  solutionError,
  onStarterCodeChange,
  onReferenceSolutionChange
}: ProblemCodeFieldsProps) {
  const ext = language === 'go' ? 'go' : 'java'

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
      <Field>
        <FieldLabel>Kode Awal Bermasalah (Starter Code)</FieldLabel>
        <CodeEditor
          title={`starter.${ext}`}
          language={language}
          enableAutocomplete
          readOnly={isFrozen}
          value={starterCode}
          onChange={onStarterCodeChange}
          aria-invalid={Boolean(starterError)}
        />
        {starterError ? <FieldError>{starterError}</FieldError> : null}
      </Field>

      <Field>
        <FieldLabel>Solusi Referensi (Internal Tutor &amp; Evaluator)</FieldLabel>
        <CodeEditor
          title={`solution.${ext}`}
          language={language}
          enableAutocomplete
          readOnly={isFrozen}
          value={referenceSolution}
          onChange={onReferenceSolutionChange}
          aria-invalid={Boolean(solutionError)}
        />
        {solutionError ? <FieldError>{solutionError}</FieldError> : null}
      </Field>
    </div>
  )
}
