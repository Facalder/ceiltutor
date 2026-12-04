import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { resolvePolicyDirective } from '@/server/policy'
import type {
  AssembledPromptPreviewDto,
  PreviewPromptAssemblyInput,
  PromptConfigDto
} from '@/shared/prompts'
import {
  assembleControlSystemPrompt,
  assembleStage1SystemPrompt,
  assembleStage2SystemPrompt
} from './prompts.assembler'
import { toPromptConfigDto } from './prompts.mapper'
import { promptsRepository } from './prompts.repository'
import type { PromptActorContext } from './prompts.types'

export interface PromptsPreviewServiceDeps {
  repository: typeof promptsRepository
}

export function createPromptsPreviewService(customDeps?: Partial<PromptsPreviewServiceDeps>) {
  const deps: PromptsPreviewServiceDeps = {
    repository: customDeps?.repository ?? promptsRepository
  }

  return {
    async resolvePromptConfig(
      promptConfigId?: string | null,
      requestId: string | null = null
    ): Promise<PromptConfigDto> {
      const bound = promptConfigId
        ? await deps.repository.findPromptConfigById(
            promptConfigId,
            false,
            undefined,
            requestId ?? undefined
          )
        : null
      const found =
        bound ??
        (await deps.repository.findActiveDefaultPromptConfig(undefined, requestId ?? undefined))
      if (!found) {
        throw new NotFoundError('Belum ada konfigurasi prompt aktif yang tersedia')
      }
      return toPromptConfigDto(found)
    },

    async previewPromptAssembly(
      actor: PromptActorContext,
      promptId: string,
      input: PreviewPromptAssemblyInput
    ): Promise<AssembledPromptPreviewDto> {
      assertRolePermission(actor.actorRole, 'config:manage')
      const found = await deps.repository.findPromptConfigById(
        promptId,
        false,
        undefined,
        actor.requestId ?? undefined
      )
      if (!found) {
        throw new NotFoundError('Konfigurasi prompt tidak ditemukan')
      }

      const problem = {
        title: input.problemTitle,
        language: input.problemLanguage,
        description: input.problemDescription,
        starterCode: input.starterCode
      }
      const isControl = input.condition === 'control'
      const directive = resolvePolicyDirective({
        mode: isControl ? 'no_ceiling' : 'adaptive_ceiling',
        lockedCeiling: isControl ? null : (input.lockedCeiling ?? 'HC0'),
        allowDirectSolution: input.allowDirectSolution
      })

      return {
        promptConfigId: found.id,
        promptVersion: found.version,
        condition: input.condition,
        problemLanguage: input.problemLanguage,
        stage1SystemPrompt: isControl ? null : assembleStage1SystemPrompt(found, problem),
        responseSystemPrompt: isControl
          ? assembleControlSystemPrompt(found, directive, problem)
          : assembleStage2SystemPrompt(found, directive, problem)
      }
    }
  }
}

export const promptsPreviewService = createPromptsPreviewService()
