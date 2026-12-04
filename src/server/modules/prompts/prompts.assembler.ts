import 'server-only'
import type { PolicyDirective } from '@/server/policy'
import {
  PROMPT_PLACEHOLDER_POLICY_DIRECTIVE,
  PROMPT_PLACEHOLDER_PROBLEM_CONTEXT
} from '@/shared/prompts'
import type { PromptConfigRowRecord, PromptProblemContext } from './prompts.types'

export function formatProblemContextBlock(problem: PromptProblemContext): string {
  return [
    '<PROBLEM_CONTEXT>',
    `Judul: ${problem.title}`,
    `Bahasa: ${problem.language}`,
    'Deskripsi Tugas:',
    problem.description,
    'Kode Awal (Berisi Kesalahan Logika):',
    '```' + problem.language,
    problem.starterCode,
    '```',
    '</PROBLEM_CONTEXT>'
  ].join('\n')
}

function injectProblemContext(template: string, problemBlock: string): string {
  if (template.includes(PROMPT_PLACEHOLDER_PROBLEM_CONTEXT)) {
    return template.replaceAll(PROMPT_PLACEHOLDER_PROBLEM_CONTEXT, problemBlock)
  }
  return `${template.trim()}\n\n${problemBlock}`
}

export function assembleStage1SystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'stage1SystemPrompt'>,
  problem: PromptProblemContext
): string {
  const problemBlock = formatProblemContextBlock(problem)
  return injectProblemContext(promptConfig.stage1SystemPrompt, problemBlock)
}

export function assembleStage2SystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'stage2TreatmentPrompt'>,
  directive: PolicyDirective,
  problem: PromptProblemContext
): string {
  const problemBlock = formatProblemContextBlock(problem)
  const directiveBlock = `<HINT_CEILING_POLICY>\n${directive.systemPromptFragment}\n</HINT_CEILING_POLICY>`

  const withDirective = promptConfig.stage2TreatmentPrompt.includes(
    PROMPT_PLACEHOLDER_POLICY_DIRECTIVE
  )
    ? promptConfig.stage2TreatmentPrompt.replaceAll(
        PROMPT_PLACEHOLDER_POLICY_DIRECTIVE,
        directiveBlock
      )
    : `${promptConfig.stage2TreatmentPrompt.trim()}\n\n${directiveBlock}`

  return injectProblemContext(withDirective, problemBlock)
}

export function assembleControlSystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'controlSystemPrompt'>,
  directive: PolicyDirective,
  problem: PromptProblemContext
): string {
  const problemBlock = formatProblemContextBlock(problem)
  const directiveBlock = `<BASELINE_POLICY>\n${directive.systemPromptFragment}\n</BASELINE_POLICY>`

  const withDirective = promptConfig.controlSystemPrompt.includes(
    PROMPT_PLACEHOLDER_POLICY_DIRECTIVE
  )
    ? promptConfig.controlSystemPrompt.replaceAll(
        PROMPT_PLACEHOLDER_POLICY_DIRECTIVE,
        directiveBlock
      )
    : `${promptConfig.controlSystemPrompt.trim()}\n\n${directiveBlock}`

  return injectProblemContext(withDirective, problemBlock)
}
