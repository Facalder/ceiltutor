import 'server-only'
import type { PolicyDirective } from '@/server/policy'
import {
  PROMPT_PLACEHOLDER_POLICY_DIRECTIVE,
  PROMPT_PLACEHOLDER_PROBLEM_CONTEXT
} from '@/shared/prompts'
import type { PromptConfigRowRecord, PromptProblemContext } from './prompts.types'

function sanitizeContextTag(value: string): string {
  return value.replace(/<\/?PROBLEM_CONTEXT>/gi, '')
}

export function formatProblemContextBlock(problem: PromptProblemContext): string {
  return [
    '<PROBLEM_CONTEXT>',
    `Judul: ${sanitizeContextTag(problem.title)}`,
    `Bahasa: ${sanitizeContextTag(problem.language)}`,
    'Deskripsi Tugas:',
    sanitizeContextTag(problem.description),
    'Kode Awal (Berisi Kesalahan Logika):',
    '```' + sanitizeContextTag(problem.language),
    sanitizeContextTag(problem.starterCode),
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
  const withProblem = injectPlaceholder(
    promptConfig.stage2TreatmentPrompt,
    PROMPT_PLACEHOLDER_PROBLEM_CONTEXT,
    formatProblemContextBlock(problem)
  )
  return injectPlaceholder(withProblem, PROMPT_PLACEHOLDER_POLICY_DIRECTIVE, directiveBlock)
}

export function assembleControlSystemPrompt(
  promptConfig: Pick<PromptConfigRowRecord, 'controlSystemPrompt'>,
  directive: PolicyDirective,
  problem: PromptProblemContext
): string {
  const directiveBlock = `<BASELINE_POLICY>\n${directive.systemPromptFragment}\n</BASELINE_POLICY>`
  const withProblem = injectPlaceholder(
    promptConfig.controlSystemPrompt,
    PROMPT_PLACEHOLDER_PROBLEM_CONTEXT,
    formatProblemContextBlock(problem)
  )
  return injectPlaceholder(withProblem, PROMPT_PLACEHOLDER_POLICY_DIRECTIVE, directiveBlock)
}
