import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import { evaluateHintCeilingPolicy, resolvePolicyDirective } from '@/server/policy'
import type {
  EffectivePolicyResolutionDto,
  PolicySimulationResultDto,
  SimulatePolicyInput
} from '@/shared/configs'
import { createEmptyProcessEvidence } from '@/shared/policy'
import { configsBindingsService } from './configs.bindings.service'
import {
  type ConfigsServiceDeps,
  getDefaultConfigsServiceDeps,
  toPolicyConfigDto
} from './configs.helpers'

export interface ConfigsSimulationServiceDeps extends ConfigsServiceDeps {
  resolveEffectivePolicy: (
    context: {
      sessionId?: string | null
      labSessionId?: string | null
      condition?: SimulatePolicyInput['condition'] | null
    },
    requestId?: string | null
  ) => Promise<EffectivePolicyResolutionDto>
}

export function createConfigsSimulationService(customDeps?: Partial<ConfigsSimulationServiceDeps>) {
  const deps: ConfigsSimulationServiceDeps = {
    ...getDefaultConfigsServiceDeps(),
    resolveEffectivePolicy: (ctx, reqId) =>
      configsBindingsService.resolveEffectivePolicy(ctx, reqId),
    ...customDeps
  }

  return {
    async simulatePolicy(
      actor: RequestActorContext,
      input: SimulatePolicyInput
    ): Promise<PolicySimulationResultDto> {
      assertRolePermission(actor.actorRole, 'config:manage')

      let policyConfig
      if (input.policyConfigId) {
        const found = await deps.policyRepository.findPolicyConfigById(
          input.policyConfigId,
          false,
          undefined,
          actor.requestId ?? undefined
        )
        if (!found) {
          throw new NotFoundError('Konfigurasi policy tidak ditemukan')
        }
        policyConfig = toPolicyConfigDto(found)
      } else {
        const resolved = await deps.resolveEffectivePolicy(
          {
            sessionId: input.sessionId,
            labSessionId: input.labSessionId,
            condition: input.condition
          },
          actor.requestId
        )
        policyConfig = resolved.policyConfig
      }

      const decision = evaluateHintCeilingPolicy({
        condition: input.condition,
        previousCeiling: input.previousCeiling,
        previousEvidence: input.previousEvidence ?? createEmptyProcessEvidence(),
        extractedEvidence: input.extractedEvidence,
        policyConfig,
        turnIndex: input.turnIndex,
        isDirectSolutionAttempt: input.isDirectSolutionAttempt
      })
      const directive = resolvePolicyDirective(decision)

      return {
        policyConfigId: policyConfig.id,
        policyVersion: policyConfig.version,
        mode: decision.mode,
        previousCeiling: decision.previousCeiling,
        computedCeiling: decision.computedCeiling,
        lockedCeiling: decision.lockedCeiling,
        nextCumulativeEvidence: decision.nextCumulativeEvidence,
        allowDirectSolution: decision.allowDirectSolution,
        appliedGuards: [...decision.appliedGuards],
        directive: {
          title: directive.title,
          allowedGuidance: directive.allowedGuidance,
          forbiddenGuidance: directive.forbiddenGuidance,
          systemPromptFragment: directive.systemPromptFragment
        }
      }
    }
  }
}

export const configsSimulationService = createConfigsSimulationService()
