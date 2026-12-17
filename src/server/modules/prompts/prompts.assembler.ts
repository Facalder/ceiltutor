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

function injectPlaceholder(template: string, placeholder: string, block: string): string {
  if (template.includes(placeholder)) {
    return template.replaceAll(placeholder, block)
  }
  return `${template.trim()}\n\n${block}`
}

export function assembleStage1SystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'stage1SystemPrompt'>,
  problem: PromptProblemContext
): string {
  return injectPlaceholder(
    promptConfig.stage1SystemPrompt,
    PROMPT_PLACEHOLDER_PROBLEM_CONTEXT,
    formatProblemContextBlock(problem)
  )
}

export function assembleStage2SystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'stage2TreatmentPrompt'>,
  directive: PolicyDirective,
  problem: PromptProblemContext
): string {
  const directiveBlock = `<HINT_CEILING_POLICY>\n${directive.systemPromptFragment}\n</HINT_CEILING_POLICY>`
  const withDirective = injectPlaceholder(
    promptConfig.stage2TreatmentPrompt,
    PROMPT_PLACEHOLDER_POLICY_DIRECTIVE,
    directiveBlock
  )
  return injectPlaceholder(
    withDirective,
    PROMPT_PLACEHOLDER_PROBLEM_CONTEXT,
    formatProblemContextBlock(problem)
  )
}

export function assembleControlSystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'controlSystemPrompt'>,
  directive: PolicyDirective,
  problem: PromptProblemContext
): string {
  const directiveBlock = `<BASELINE_POLICY>\n${directive.systemPromptFragment}\n</BASELINE_POLICY>`
  const withDirective = injectPlaceholder(
    promptConfig.controlSystemPrompt,
    PROMPT_PLACEHOLDER_POLICY_DIRECTIVE,
    directiveBlock
  )
  return injectPlaceholder(
    withDirective,
    PROMPT_PLACEHOLDER_PROBLEM_CONTEXT,
    formatProblemContextBlock(problem)
  )
}
