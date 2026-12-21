import { and, eq, inArray, isNull } from 'drizzle-orm'
import type { DbTransaction } from '@/server/db'
import { configBindings, llmConfigs, policyConfigs, promptConfigs } from '@/server/db/schema'
import type { ServerEnv } from '@/server/env'
import type { ExperimentGroup } from '@/shared/constants'
import { PROMPT_PLACEHOLDER_POLICY_DIRECTIVE } from '@/shared/prompts'
import { seedConsentAndTamInstruments, seedDefaultProblems } from './seed-catalog-data'

export interface SeededExperimentRefs {
  treatmentPolicyId: string
  controlPolicyId: string
  llmConfigId: string
  promptConfigId: string
  consentProtocolId: string
  consentProtocolVersion: string
  tamInstrumentId: string
  tamQuestionIds: Array<{ id: string; itemCode: string }>
  problemIds: Map<string, string>
}

async function ensureConditionGlobalBinding(
  tx: DbTransaction,
  params: {
    name: string
    condition: ExperimentGroup
    policyConfigId: string
    promptConfigId: string
    llmConfigId: string
    tamInstrumentId: string
    consentProtocolId: string
    actorId: string | null
  }
): Promise<void> {
  const existing = await tx
    .select({ id: configBindings.id })
    .from(configBindings)
    .where(
      and(
        eq(configBindings.scopeType, 'global'),
        eq(configBindings.targetCondition, params.condition),
        eq(configBindings.isActive, true),
        isNull(configBindings.deletedAt)
      )
    )
    .limit(1)
  if (existing.length > 0) {
    return
  }

  await tx.insert(configBindings).values({
    name: params.name,
    scopeType: 'global',
    scopeTargetId: null,
    targetCondition: params.condition,
    policyConfigId: params.policyConfigId,
    promptConfigId: params.promptConfigId,
    llmConfigId: params.llmConfigId,
    tamInstrumentId: params.tamInstrumentId,
    consentProtocolId: params.consentProtocolId,
    priority: 10,
    isActive: true,
    createdBy: params.actorId,
    updatedBy: params.actorId
  })
}

export async function seedDefaultExperimentData(
  tx: DbTransaction,
  env: ServerEnv,
  actorId: string | null
): Promise<SeededExperimentRefs> {
  await tx
    .insert(policyConfigs)
    .values([
      {
        version: 'v1.0.0-default',
        name: 'Kebijakan Standar HC0-HC3',
        enableHintCeiling: true,
        maxCeiling: 'HC3',
        requireExpectedOutputForHc1: true,
        requireTracingForHc2: true,
        requireHypothesisForHc3: true,
        rulesConfig: {
          allowDirectSolution: false,
          cumulativeEvidenceEnabled: true,
          customRules: {}
        },
        isActive: true,
        createdBy: actorId,
        updatedBy: actorId
      },
      {
        version: 'v1.0.0-control-baseline',
        name: 'Kebijakan Baseline Kontrol',
        enableHintCeiling: false,
        maxCeiling: 'HC0',
        requireExpectedOutputForHc1: false,
        requireTracingForHc2: false,
        requireHypothesisForHc3: false,
        rulesConfig: {
          allowDirectSolution: false,
          cumulativeEvidenceEnabled: false,
          customRules: {}
        },
        isActive: true,
        createdBy: actorId,
        updatedBy: actorId
      }
    ])
    .onConflictDoNothing()

  const policyRows = await tx
    .select({ id: policyConfigs.id, version: policyConfigs.version })
    .from(policyConfigs)
    .where(
      and(
        inArray(policyConfigs.version, ['v1.0.0-default', 'v1.0.0-control-baseline']),
        isNull(policyConfigs.deletedAt)
      )
    )
  const policyByVersion = new Map(policyRows.map((row) => [row.version, row.id]))
  const treatmentPolicyId = policyByVersion.get('v1.0.0-default')!
  const controlPolicyId = policyByVersion.get('v1.0.0-control-baseline') ?? treatmentPolicyId

  await tx
    .insert(llmConfigs)
    .values({
      name: 'Gemini Default Pool',
      version: 'v1.0.0',
      provider: 'google_gemini',
      modelId: env.GEMINI_MODEL_ID,
      apiKeyEnvKey: 'GEMINI_API_KEY',
      temperature: env.GEMINI_TEMPERATURE,
      topP: env.GEMINI_TOP_P,
      timeoutMs: env.GEMINI_TIMEOUT_MS,
      maxConcurrency: env.LLM_MAX_CONCURRENCY,
      priority: 1,
      isActive: true,
      createdBy: actorId,
      updatedBy: actorId
    })
    .onConflictDoNothing()

  const defaultLlmRows = await tx
    .select({ id: llmConfigs.id })
    .from(llmConfigs)
    .where(and(eq(llmConfigs.name, 'Gemini Default Pool'), isNull(llmConfigs.deletedAt)))
    .limit(1)
  const llmConfigId = defaultLlmRows[0]!.id

  await tx
    .insert(promptConfigs)
    .values({
      version: 'v1.0.0-default',
      defaultLlmConfigId: llmConfigId,
      stage1SystemPrompt:
        'Ekstrak bukti proses debugging mahasiswa secara objektif ke JSON terstruktur.',
      stage2TreatmentPrompt: `Anda adalah tutor debugging Socratic. Patuhi batas bantuan berikut:\n${PROMPT_PLACEHOLDER_POLICY_DIRECTIVE}\nJangan pernah memberikan solusi kode lengkap.`,
      controlSystemPrompt:
        'Anda adalah tutor debugging. Berikan panduan debugging yang membantu tanpa langsung memberi solusi kode penuh.',
      isActive: true,
      createdBy: actorId,
      updatedBy: actorId
    })
    .onConflictDoNothing()

  const promptRows = await tx
    .select({ id: promptConfigs.id })
    .from(promptConfigs)
    .where(and(eq(promptConfigs.version, 'v1.0.0-default'), isNull(promptConfigs.deletedAt)))
    .limit(1)
  const promptConfigId = promptRows[0]!.id

  const instruments = await seedConsentAndTamInstruments(tx, actorId)
  const problemIds = await seedDefaultProblems(tx, actorId)

  await ensureConditionGlobalBinding(tx, {
    name: 'Global Treatment HC0-HC3',
    condition: 'treatment',
    policyConfigId: treatmentPolicyId,
    promptConfigId,
    llmConfigId,
    tamInstrumentId: instruments.tamInstrumentId,
    consentProtocolId: instruments.consentProtocolId,
    actorId
  })
  await ensureConditionGlobalBinding(tx, {
    name: 'Global Control Baseline',
    condition: 'control',
    policyConfigId: controlPolicyId,
    promptConfigId,
    llmConfigId,
    tamInstrumentId: instruments.tamInstrumentId,
    consentProtocolId: instruments.consentProtocolId,
    actorId
  })
  await ensureConditionGlobalBinding(tx, {
    name: 'Global Pilot HC0-HC3',
    condition: 'pilot',
    policyConfigId: treatmentPolicyId,
    promptConfigId,
    llmConfigId,
    tamInstrumentId: instruments.tamInstrumentId,
    consentProtocolId: instruments.consentProtocolId,
    actorId
  })

  return {
    treatmentPolicyId,
    controlPolicyId,
    llmConfigId,
    promptConfigId,
    consentProtocolId: instruments.consentProtocolId,
    consentProtocolVersion: instruments.consentProtocolVersion,
    tamInstrumentId: instruments.tamInstrumentId,
    tamQuestionIds: instruments.tamQuestionIds,
    problemIds
  }
}
