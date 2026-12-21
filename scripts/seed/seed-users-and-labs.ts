import { and, eq, inArray, isNull } from 'drizzle-orm'
import { hashSecretValue } from '@/server/auth/crypto'
import type { DbTransaction } from '@/server/db'
import { account, labSessions, participantCredentials, user } from '@/server/db/schema'
import type { ExperimentGroup, UserRole } from '@/shared/constants'
import { ensureRoleAssignment } from './seed-rbac'

export interface SeededUsersAndLabsRefs {
  moderators: Array<{ id: string; email: string }>
  students: Array<{ id: string; nim: string; experimentGroup: ExperimentGroup }>
  labSessionIds: Map<string, string>
}

const DEMO_MODERATORS = [
  { name: 'Moderator Lab Satu', email: 'moderator1@ceiltutor.local' },
  { name: 'Moderator Lab Dua', email: 'moderator2@ceiltutor.local' }
] as const

const DEMO_STUDENTS: Array<{
  name: string
  email: string
  nim: string
  experimentGroup: ExperimentGroup
}> = [
  {
    name: 'Budi Santoso',
    email: '2201020001@student.ceiltutor.local',
    nim: '2201020001',
    experimentGroup: 'treatment'
  },
  {
    name: 'Siti Rahma',
    email: '2201020002@student.ceiltutor.local',
    nim: '2201020002',
    experimentGroup: 'control'
  },
  {
    name: 'Ahmad Fauzi',
    email: '2201020003@student.ceiltutor.local',
    nim: '2201020003',
    experimentGroup: 'treatment'
  },
  {
    name: 'Dewi Lestari',
    email: '2201020004@student.ceiltutor.local',
    nim: '2201020004',
    experimentGroup: 'control'
  },
  {
    name: 'Rizky Pratama',
    email: '2201020005@student.ceiltutor.local',
    nim: '2201020005',
    experimentGroup: 'pilot'
  },
  {
    name: 'Nadia Kusuma',
    email: '2201020006@student.ceiltutor.local',
    nim: '2201020006',
    experimentGroup: 'pilot'
  }
]

const DEMO_LAB_SESSIONS: Array<{
  code: string
  title: string
  meetingNumber: number
  targetCondition: ExperimentGroup
}> = [
  {
    code: 'LAB-M1-TRT',
    title: 'Praktikum Pertemuan 1 - Kelas Treatment',
    meetingNumber: 1,
    targetCondition: 'treatment'
  },
  {
    code: 'LAB-M1-CTL',
    title: 'Praktikum Pertemuan 1 - Kelas Control',
    meetingNumber: 1,
    targetCondition: 'control'
  },
  {
    code: 'LAB-M2-PLT',
    title: 'Praktikum Pertemuan 2 - Kelas Pilot',
    meetingNumber: 2,
    targetCondition: 'pilot'
  }
]

export async function seedUsersAndLabs(
  tx: DbTransaction,
  params: {
    roleIds: Map<UserRole, string>
    actorId: string | null
    moderatorPassword?: string
    studentPin?: string
  }
): Promise<SeededUsersAndLabsRefs> {
  await tx
    .insert(user)
    .values([
      ...DEMO_MODERATORS.map((mod) => ({
        name: mod.name,
        email: mod.email,
        emailVerified: true,
        role: 'moderator' as const
      })),
      ...DEMO_STUDENTS.map((stu) => ({
        name: stu.name,
        email: stu.email,
        emailVerified: true,
        role: 'student' as const,
        nim: stu.nim,
        experimentGroup: stu.experimentGroup
      }))
    ])
    .onConflictDoNothing()

  const moderatorEmails = DEMO_MODERATORS.map((item) => item.email)
  const studentNims = DEMO_STUDENTS.map((item) => item.nim)

  const [modRows, studentRows] = await Promise.all([
    tx
      .select({ id: user.id, email: user.email })
      .from(user)
      .where(and(inArray(user.email, moderatorEmails), isNull(user.deletedAt))),
    tx
      .select({ id: user.id, nim: user.nim, experimentGroup: user.experimentGroup })
      .from(user)
      .where(and(inArray(user.nim, studentNims), isNull(user.deletedAt)))
  ])

  const modRoleId = params.roleIds.get('moderator')
  const studentRoleId = params.roleIds.get('student')
  const modPasswordHash = params.moderatorPassword
    ? await hashSecretValue(params.moderatorPassword)
    : null
  const studentPinHash = params.studentPin ? await hashSecretValue(params.studentPin) : null

  for (const mod of modRows) {
    if (modRoleId) {
      await ensureRoleAssignment(tx, mod.id, modRoleId, params.actorId)
    }
    if (modPasswordHash) {
      const existingAcc = await tx
        .select({ id: account.id })
        .from(account)
        .where(and(eq(account.userId, mod.id), eq(account.providerId, 'credential')))
        .limit(1)
      if (existingAcc.length === 0) {
        await tx.insert(account).values({
          accountId: mod.id,
          providerId: 'credential',
          userId: mod.id,
          password: modPasswordHash
        })
      }
    }
  }

  for (const stu of studentRows) {
    if (studentRoleId) {
      await ensureRoleAssignment(tx, stu.id, studentRoleId, params.actorId)
    }
    if (studentPinHash && stu.nim) {
      const existingPin = await tx
        .select({ id: participantCredentials.id })
        .from(participantCredentials)
        .where(
          and(eq(participantCredentials.userId, stu.id), isNull(participantCredentials.revokedAt))
        )
        .limit(1)
      if (existingPin.length === 0) {
        await tx.insert(participantCredentials).values({
          userId: stu.id,
          nim: stu.nim,
          pinHash: studentPinHash,
          createdBy: params.actorId
        })
      }
    }
  }

  await tx
    .insert(labSessions)
    .values(
      DEMO_LAB_SESSIONS.map((lab) => ({
        ...lab,
        isGateOpen: false,
        isActive: true,
        createdBy: params.actorId,
        updatedBy: params.actorId
      }))
    )
    .onConflictDoNothing()

  const labRows = await tx
    .select({ id: labSessions.id, code: labSessions.code })
    .from(labSessions)
    .where(
      and(
        inArray(
          labSessions.code,
          DEMO_LAB_SESSIONS.map((item) => item.code)
        ),
        isNull(labSessions.deletedAt)
      )
    )

  return {
    moderators: modRows,
    students: studentRows
      .filter((item): item is { id: string; nim: string; experimentGroup: ExperimentGroup } =>
        Boolean(item.nim && item.experimentGroup)
      )
      .sort((a, b) => a.nim.localeCompare(b.nim)),
    labSessionIds: new Map(labRows.map((row) => [row.code, row.id]))
  }
}
