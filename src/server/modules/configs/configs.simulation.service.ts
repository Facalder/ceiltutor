import 'server-only'
import { NotFoundError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
import { evaluateHintCeilingPolicy, resolvePolicyDirective } from '@/server/policy'
import type {
  EffectivePolicyResolutionDto,
  PolicySimulationResultDto,
  SimulatePolicyInput
} from '@/shared/configs'
import { createEmptyProcessEvidence } from '@/shared/policy'
import { type ConfigsServiceDeps, getDefaultConfigsServiceDeps } from './configs.helpers'
import { toPolicyConfigDto } from './configs.mapper'
import type { ConfigActorContext } from './configs.types'

export function createConfigsSimulationService(customDeps?: Partial<ConfigsServiceDeps>) {
  const deps: ConfigsServiceDeps = {
    ...getDefaultConfigsServiceDeps(),
    ...customDeps
  }

  return {
    async simulatePolicy(
      actor: ConfigActorContext,
      input: SimulatePolicyInput,
      resolveEffectiveFn: (
        context: {
          sessionId?: string | null
          labSessionId?: string | null
          condition?: SimulatePolicyInput['condition'] | null
        },
        requestId?: string | null
      ) => Promise<EffectivePolicyResolutionDto>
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
        const resolved = await resolveEffectiveFn(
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
