import { and, eq, isNull } from 'drizzle-orm'
import type { DbTransaction } from '@/server/db'
import {
  activityEvents,
  chatTurns,
  consentRecords,
  llmCallLogs,
  tutorSessions
} from '@/server/db/schema'
import type { SeededExperimentRefs } from './seed-experiment'
import { seedRatingsTamAndAuditLogs } from './seed-ratings-and-logs'
import type { SeededUsersAndLabsRefs } from './seed-users-and-labs'

async function ensureDemoSessionAndTurns(
  tx: DbTransaction,
  params: {
    userId: string
    problemId: string
    labSessionId: string | null
    policyConfigId: string
    promptConfigId: string
    condition: 'treatment' | 'control'
    language: 'go' | 'java'
    status: 'active' | 'completed'
    turns: Array<{
      turnIndex: number
      studentMessage: string
      tutorResponse: string
      previousCeiling: 'HC0' | 'HC1' | null
      lockedCeiling: 'HC0' | 'HC1' | null
      hasSymptom: boolean
      hasExpected: boolean
      hasActual: boolean
      latencyMs: number
    }>
    llmConfigId: string
  }
): Promise<{ sessionId: string; turnIds: string[] }> {
  const existing = await tx
    .select({ id: tutorSessions.id })
    .from(tutorSessions)
    .where(
      and(
        eq(tutorSessions.userId, params.userId),
        eq(tutorSessions.problemId, params.problemId),
        isNull(tutorSessions.deletedAt)
      )
    )
    .limit(1)

  if (existing.length > 0) {
    const existingTurns = await tx
      .select({ id: chatTurns.id })
      .from(chatTurns)
      .where(eq(chatTurns.sessionId, existing[0]!.id))
    return { sessionId: existing[0]!.id, turnIds: existingTurns.map((t) => t.id) }
  }

  const lastTurn = params.turns[params.turns.length - 1]
  const insertedSession = await tx
    .insert(tutorSessions)
    .values({
      userId: params.userId,
      problemId: params.problemId,
      labSessionId: params.labSessionId,
      policyConfigId: params.policyConfigId,
      promptConfigId: params.promptConfigId,
      problemVersion: 'v1.0.0',
      condition: params.condition,
      language: params.language,
      meetingNumber: 1,
      currentCeiling: lastTurn?.lockedCeiling ?? 'HC0',
      cumulativeEvidence: {
        hasSymptom: Boolean(lastTurn?.hasSymptom),
        hasExpectedOutput: Boolean(lastTurn?.hasExpected),
        hasActualOutput: Boolean(lastTurn?.hasActual),
        hasTracingResult: false,
        hasHypothesis: false,
        observedCodeArea: params.condition === 'treatment' ? 'loop condition' : null,
        summary: params.condition === 'treatment' ? 'Gejala dan hasil aktual dilaporkan' : null
      },
      turnCount: params.turns.length,
      status: params.status,
      endedAt: params.status === 'completed' ? new Date() : null
    })
    .returning({ id: tutorSessions.id })

  const sessionId = insertedSession[0]!.id
  const turnIds: string[] = []

  for (const turn of params.turns) {
    const evidence =
      params.condition === 'treatment'
        ? {
            hasSymptom: turn.hasSymptom,
            hasExpectedOutput: turn.hasExpected,
            hasActualOutput: turn.hasActual,
            hasTracingResult: false,
            hasHypothesis: false,
            observedCodeArea: 'loop condition',
            summary: 'Observasi awal mahasiswa'
          }
        : null
    const insertedTurn = await tx
      .insert(chatTurns)
      .values({
        sessionId,
        turnIndex: turn.turnIndex,
        studentMessage: turn.studentMessage,
        extractedEvidence: evidence,
        cumulativeEvidenceSnapshot: evidence ?? {
          hasSymptom: false,
          hasExpectedOutput: false,
          hasActualOutput: false,
          hasTracingResult: false,
          hasHypothesis: false,
          observedCodeArea: null,
          summary: null
        },
        previousCeiling: turn.previousCeiling,
        lockedCeiling: turn.lockedCeiling,
        tutorResponse: turn.tutorResponse,
        promptConfigId: params.promptConfigId,
        llmConfigId: params.llmConfigId,
        modelId: 'gemini-2.5-flash',
        latencyMs: turn.latencyMs
      })
      .returning({ id: chatTurns.id })

    const turnId = insertedTurn[0]!.id
    turnIds.push(turnId)

    await tx.insert(llmCallLogs).values({
      requestId: `seed-req-${sessionId.slice(0, 8)}-${turn.turnIndex}`,
      sessionId,
      turnId,
      stage: params.condition === 'treatment' ? 'stage2_generate' : 'control_generate',
      condition: params.condition,
      attemptNumber: 1,
      promptConfigId: params.promptConfigId,
      llmConfigId: params.llmConfigId,
      modelId: 'gemini-2.5-flash',
      temperature: 0.2,
      topP: 0.95,
      status: 'success',
      httpStatus: 200,
      durationMs: turn.latencyMs,
      promptTokens: 180,
      completionTokens: 65,
      totalTokens: 245
    })
  }

  await tx.insert(activityEvents).values({
    userId: params.userId,
    sessionId,
    eventType: params.status === 'completed' ? 'session_completed' : 'problem_opened',
    metadata: { seeded: true }
  })

  return { sessionId, turnIds }
}

export async function seedResearchFlowSampleData(
  tx: DbTransaction,
  params: {
    experiment: SeededExperimentRefs
    usersAndLabs: SeededUsersAndLabsRefs
    pseudonymSecret: string
    actorId: string | null
  }
): Promise<void> {
  const students = params.usersAndLabs.students
  const moderators = params.usersAndLabs.moderators
  if (students.length < 2 || moderators.length < 2) {
    return
  }

  await tx
    .insert(consentRecords)
    .values(
      students.slice(0, 4).map((student) => ({
        userId: student.id,
        consentProtocolId: params.experiment.consentProtocolId,
        protocolVersion: params.experiment.consentProtocolVersion,
        experimentGroupSnapshot: student.experimentGroup,
        accepted: true
      }))
    )
    .onConflictDoNothing()

  const goProblemId = params.experiment.problemIds.get('PROB-GO-01')
  const javaProblemId = params.experiment.problemIds.get('PROB-JAVA-01')
  if (!goProblemId || !javaProblemId) {
    return
  }

  const trtStudent = students[0]!
  const ctlStudent = students[1]!

  const trtSession = await ensureDemoSessionAndTurns(tx, {
    userId: trtStudent.id,
    problemId: goProblemId,
    labSessionId: params.usersAndLabs.labSessionIds.get('LAB-M1-TRT') ?? null,
    policyConfigId: params.experiment.treatmentPolicyId,
    promptConfigId: params.experiment.promptConfigId,
    condition: 'treatment',
    language: 'go',
    status: 'active',
    llmConfigId: params.experiment.llmConfigId,
    turns: [
      {
        turnIndex: 1,
        studentMessage: 'Kenapa fungsi FindIndex saya selalu gagal untuk angka terakhir?',
        tutorResponse:
          'Bisa ceritakan masukan apa yang Anda uji, keluaran yang diharapkan, dan keluaran aktualnya?',
        previousCeiling: 'HC0',
        lockedCeiling: 'HC0',
        hasSymptom: true,
        hasExpected: false,
        hasActual: false,
        latencyMs: 640
      },
      {
        turnIndex: 2,
        studentMessage: 'Input [4, 7, 9] target 9 harusnya keluar 2, tetapi malah keluar -1.',
        tutorResponse:
          'Coba telusuri nilai variabel indeks i pada setiap iterasi perulangan hingga sebelum loop berhenti.',
        previousCeiling: 'HC0',
        lockedCeiling: 'HC1',
        hasSymptom: true,
        hasExpected: true,
        hasActual: true,
        latencyMs: 780
      }
    ]
  })

  await ensureDemoSessionAndTurns(tx, {
    userId: ctlStudent.id,
    problemId: javaProblemId,
    labSessionId: params.usersAndLabs.labSessionIds.get('LAB-M1-CTL') ?? null,
    policyConfigId: params.experiment.controlPolicyId,
    promptConfigId: params.experiment.promptConfigId,
    condition: 'control',
    language: 'java',
    status: 'completed',
    llmConfigId: params.experiment.llmConfigId,
    turns: [
      {
        turnIndex: 1,
        studentMessage: 'Array negatif semua di findMax malah keluar 0, salah di mana ya?',
        tutorResponse:
          'Perhatikan nilai awal variabel max = 0 sebelum loop perbandingan dimulai pada elemen array negatif.',
        previousCeiling: null,
        lockedCeiling: null,
        hasSymptom: false,
        hasExpected: false,
        hasActual: false,
        latencyMs: 520
      }
    ]
  })

  await seedRatingsTamAndAuditLogs(tx, {
    ...params,
    trtTurnIds: trtSession.turnIds
  })
}
