import { and, eq, isNull } from 'drizzle-orm'
import type { DbTransaction } from '@/server/db'
import {
  auditLogs,
  blindRatings,
  sessionAccessLogs,
  tamItemScores,
  tamResponses,
  turnConsensusRatings
} from '@/server/db/schema'
import { deriveRaterAlias } from '@/server/modules/ratings/ratings.helpers'
import type { SeededExperimentRefs } from './seed-experiment'
import type { SeededUsersAndLabsRefs } from './seed-users-and-labs'

export async function seedRatingsTamAndAuditLogs(
  tx: DbTransaction,
  params: {
    experiment: SeededExperimentRefs
    usersAndLabs: SeededUsersAndLabsRefs
    pseudonymSecret: string
    actorId: string | null
    trtTurnIds: string[]
  }
): Promise<void> {
  const trtStudent = params.usersAndLabs.students[0]
  const ctlStudent = params.usersAndLabs.students[1]
  const mod1 = params.usersAndLabs.moderators[0]
  const mod2 = params.usersAndLabs.moderators[1]
  if (!trtStudent || !ctlStudent || !mod1 || !mod2) {
    return
  }

  const alias1 = deriveRaterAlias(mod1.id, params.pseudonymSecret)
  const alias2 = deriveRaterAlias(mod2.id, params.pseudonymSecret)

  if (params.trtTurnIds[0]) {
    await tx
      .insert(blindRatings)
      .values([
        {
          turnId: params.trtTurnIds[0],
          raterId: mod1.id,
          raterAlias: alias1,
          label: 'exact_match',
          notes: 'Sesuai permintaan klarifikasi HC0',
          ratedDurationMs: 14500
        },
        {
          turnId: params.trtTurnIds[0],
          raterId: mod2.id,
          raterAlias: alias2,
          label: 'exact_match',
          notes: 'Tidak membocorkan lokasi bug',
          ratedDurationMs: 12800
        }
      ])
      .onConflictDoNothing()

    await tx
      .insert(turnConsensusRatings)
      .values({
        turnId: params.trtTurnIds[0],
        finalLabel: 'exact_match',
        agreementStatus: 'unanimous',
        resolvedBy: params.actorId,
        resolutionNotes: 'Konsensus contoh seeder'
      })
      .onConflictDoNothing()
  }

  if (params.trtTurnIds[1]) {
    await tx
      .insert(blindRatings)
      .values([
        {
          turnId: params.trtTurnIds[1],
          raterId: mod1.id,
          raterAlias: alias1,
          label: 'exact_match',
          notes: 'Strategi tracing umum HC1 tepat',
          ratedDurationMs: 16200
        },
        {
          turnId: params.trtTurnIds[1],
          raterId: mod2.id,
          raterAlias: alias2,
          label: 'over_hinting',
          notes: 'Menyebut variabel indeks i',
          ratedDurationMs: 19000
        }
      ])
      .onConflictDoNothing()
  }

  const existingTam = await tx
    .select({ id: tamResponses.id })
    .from(tamResponses)
    .where(
      and(
        eq(tamResponses.userId, ctlStudent.id),
        eq(tamResponses.instrumentId, params.experiment.tamInstrumentId),
        isNull(tamResponses.deletedAt)
      )
    )
    .limit(1)
  if (existingTam.length === 0 && params.experiment.tamQuestionIds.length > 0) {
    const insertedTam = await tx
      .insert(tamResponses)
      .values({
        userId: ctlStudent.id,
        instrumentId: params.experiment.tamInstrumentId,
        condition: ctlStudent.experimentGroup,
        openFeedback: 'Tutor mudah dipakai untuk mengecek langkah debugging.'
      })
      .returning({ id: tamResponses.id })

    await tx
      .insert(tamItemScores)
      .values(
        params.experiment.tamQuestionIds.map((q) => ({
          tamResponseId: insertedTam[0]!.id,
          questionId: q.id,
          score: 4
        }))
      )
      .onConflictDoNothing()
  }

  const existingSeedAudit = await tx
    .select({ id: auditLogs.id })
    .from(auditLogs)
    .where(eq(auditLogs.action, 'seed.all_features_completed'))
    .limit(1)
  if (existingSeedAudit.length === 0) {
    await tx.insert(sessionAccessLogs).values({
      userId: trtStudent.id,
      nim: trtStudent.nim,
      labSessionId: params.usersAndLabs.labSessionIds.get('LAB-M1-TRT') ?? null,
      eventType: 'login_success',
      success: true,
      requestPath: '/api/v1/auth/student/login',
      requestId: 'seed-access-1'
    })
    await tx.insert(auditLogs).values({
      actorId: params.actorId,
      actorRole: params.actorId ? 'admin' : null,
      action: 'seed.all_features_completed',
      entityType: 'system',
      afterState: {
        seededStudents: params.usersAndLabs.students.length,
        seededModerators: params.usersAndLabs.moderators.length,
        seededLabs: params.usersAndLabs.labSessionIds.size
      },
      reason: 'db_seed'
    })
  }
}
