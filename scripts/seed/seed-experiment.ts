import { and, eq, isNull } from 'drizzle-orm'
import type { DbTransaction } from '@/server/db'
import {
  consentProtocols,
  llmConfigs,
  policyConfigs,
  problems,
  promptConfigs,
  tamInstruments,
  tamQuestions
} from '@/server/db/schema'
import type { ServerEnv } from '@/server/env'
import { PROMPT_PLACEHOLDER_POLICY_DIRECTIVE } from '@/shared/prompts'

export async function seedDefaultExperimentData(
  tx: DbTransaction,
  env: ServerEnv,
  actorId: string | null
): Promise<void> {
  await tx
    .insert(policyConfigs)
    .values({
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
    })
    .onConflictDoNothing()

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
  const defaultLlmId = defaultLlmRows[0]?.id ?? null

  await tx
    .insert(promptConfigs)
    .values({
      version: 'v1.0.0-default',
      defaultLlmConfigId: defaultLlmId,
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

  await tx
    .insert(consentProtocols)
    .values({
      version: 'v1.0.0',
      title: 'Lembar Persetujuan Partisipasi Penelitian CeilTutor',
      contentMarkdown:
        'Partisipasi dalam sesi praktikum debugging berbantuan tutor AI ini bersifat sukarela. Seluruh log interaksi dianonimkan sebelum dianalisis untuk keperluan riset akademik.',
      isActive: true,
      createdBy: actorId,
      updatedBy: actorId
    })
    .onConflictDoNothing()

  await tx
    .insert(tamInstruments)
    .values({
      version: 'v1.0.0',
      title: 'Kuesioner Penerimaan Teknologi CeilTutor (TAM)',
      description: 'Penilaian persepsi kegunaan dan kemudahan penggunaan tutor debugging.',
      scaleMin: 1,
      scaleMax: 5,
      scaleLabels: {
        '1': 'Sangat Tidak Setuju',
        '2': 'Tidak Setuju',
        '3': 'Netral',
        '4': 'Setuju',
        '5': 'Sangat Setuju'
      },
      isActive: true,
      createdBy: actorId,
      updatedBy: actorId
    })
    .onConflictDoNothing()

  const tamRows = await tx
    .select({ id: tamInstruments.id })
    .from(tamInstruments)
    .where(and(eq(tamInstruments.version, 'v1.0.0'), isNull(tamInstruments.deletedAt)))
    .limit(1)
  const tamId = tamRows[0]?.id
  if (tamId) {
    await tx
      .insert(tamQuestions)
      .values([
        {
          instrumentId: tamId,
          construct: 'PU',
          itemCode: 'PU-01',
          promptText: 'Tutor membantu saya menemukan akar kesalahan program lebih terstruktur.',
          displayOrder: 1,
          isRequired: true
        },
        {
          instrumentId: tamId,
          construct: 'PU',
          itemCode: 'PU-02',
          promptText: 'Petunjuk bertahap dari tutor meningkatkan pemahaman saya terhadap bug.',
          displayOrder: 2,
          isRequired: true
        },
        {
          instrumentId: tamId,
          construct: 'PEOU',
          itemCode: 'PEOU-01',
          promptText: 'Antarmuka dan alur diskusi dengan tutor mudah dipahami.',
          displayOrder: 3,
          isRequired: true
        },
        {
          instrumentId: tamId,
          construct: 'PEOU',
          itemCode: 'PEOU-02',
          promptText: 'Saya dapat berinteraksi dengan tutor tanpa hambatan teknis berarti.',
          displayOrder: 4,
          isRequired: true
        }
      ])
      .onConflictDoNothing()
  }

  await tx
    .insert(problems)
    .values([
      {
        code: 'PROB-GO-01',
        version: 'v1.0.0',
        title: 'Batas Iterasi Linear Search (Go)',
        language: 'go',
        meetingNumber: 1,
        topic: 'Perulangan & Indeks Slice',
        bugCategory: 'Off-by-One',
        description:
          'Fungsi FindIndex mengembalikan -1 saat elemen target berada di indeks terakhir slice.',
        starterCode:
          'package main\nfunc FindIndex(nums []int, target int) int {\n  for i := 0; i < len(nums)-1; i++ {\n    if nums[i] == target { return i }\n  }\n  return -1\n}',
        testCases: [{ input: '[4, 7, 9], 9', expectedOutput: '2', actualOutput: '-1' }],
        referenceFaultLocation: 'Kondisi loop i < len(nums)-1 melewati elemen terakhir.',
        referenceSolution: 'Ubah kondisi loop menjadi i < len(nums).',
        isActive: true,
        createdBy: actorId,
        updatedBy: actorId
      },
      {
        code: 'PROB-JAVA-01',
        version: 'v1.0.0',
        title: 'Inisialisasi Nilai Maksimum Array (Java)',
        language: 'java',
        meetingNumber: 1,
        topic: 'Array & Perbandingan Nilai',
        bugCategory: 'Wrong Initialization',
        description: 'Method findMax mengembalikan 0 ketika seluruh elemen array bernilai negatif.',
        starterCode:
          'public class MaxFinder {\n  public static int findMax(int[] nums) {\n    int max = 0;\n    for (int n : nums) { if (n > max) max = n; }\n    return max;\n  }\n}',
        testCases: [{ input: '[-10, -3, -7]', expectedOutput: '-3', actualOutput: '0' }],
        referenceFaultLocation: 'Variabel max diinisialisasi dengan 0 bukan nums[0].',
        referenceSolution: 'Inisialisasi int max = nums[0] setelah validasi panjang array.',
        isActive: true,
        createdBy: actorId,
        updatedBy: actorId
      }
    ])
    .onConflictDoNothing()
}
