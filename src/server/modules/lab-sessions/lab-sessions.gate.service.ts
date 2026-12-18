import 'server-only'
import { ConflictError, NotFoundError, ValidationError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import type {
  GenerateLabSessionOtpInput,
  LabSessionDto,
  LabSessionOtpGeneratedDto,
  ToggleLabSessionGateInput
} from '@/shared/lab-sessions'
import {
  getDefaultLabSessionsServiceDeps,
  type LabSessionsServiceDeps,
  recordLabSessionAudit,
  requireActiveLabSession,
  toLabSessionDtoForRole
} from './lab-sessions.helpers'

const MAX_UNIQUE_OTP_ATTEMPTS = 5

async function hasCollidingOpenGateOtp(
  deps: LabSessionsServiceDeps,
  plainOtp: string,
  otherHashes: readonly string[]
): Promise<boolean> {
  for (const hash of otherHashes) {
    if (await deps.verifySecret(plainOtp, hash)) {
      return true
    }
  }
  return false
}

async function generateDistinctOtp(
  deps: LabSessionsServiceDeps,
  labSessionId: string,
  now: Date,
  length: number,
  requestId?: string | null
): Promise<string> {
  const otherHashes = await deps.repository.findActiveOpenGateOtpHashes(
    labSessionId,
    now,
    undefined,
    requestId ?? undefined
  )
  for (let attempt = 0; attempt < MAX_UNIQUE_OTP_ATTEMPTS; attempt += 1) {
    const candidate = deps.generateNumericOtp(length)
    if (!(await hasCollidingOpenGateOtp(deps, candidate, otherHashes))) {
      return candidate
    }
  }
  throw new ConflictError('Gagal membuat OTP unik terhadap sesi lab aktif lain, silakan coba lagi')
}

export function createLabSessionsGateService(customDeps?: Partial<LabSessionsServiceDeps>) {
  const deps: LabSessionsServiceDeps = {
    ...getDefaultLabSessionsServiceDeps(),
    ...customDeps
  }

  return {
    async toggleLabSessionGate(
      actor: RequestActorContext,
      labSessionId: string,
      input: ToggleLabSessionGateInput
    ): Promise<LabSessionDto> {
      assertRolePermission(actor.actorRole, 'lab_session:manage_gate')
      const existing = await requireActiveLabSession(deps, labSessionId, actor.requestId)
      if (input.isGateOpen && !existing.isActive) {
        throw new ConflictError('Gerbang tidak dapat dibuka saat sesi lab berstatus nonaktif')
      }

      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.updateLabSession(
          existing.id,
          { isGateOpen: input.isGateOpen, updatedBy: actor.actorId },
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new NotFoundError('Sesi lab tidak ditemukan')
        }
        await recordLabSessionAudit(deps, tx, actor, {
          action: 'lab_sessions.gate_updated',
          entityId: saved.id,
          beforeState: { isGateOpen: existing.isGateOpen },
          afterState: { isGateOpen: saved.isGateOpen },
          reason: input.reason ?? null
        })
        return saved
      })

      return toLabSessionDtoForRole(updated, actor.actorRole, deps.now())
    },

    async generateLabSessionOtp(
      actor: RequestActorContext,
      labSessionId: string,
      input: GenerateLabSessionOtpInput
    ): Promise<LabSessionOtpGeneratedDto> {
      assertRolePermission(actor.actorRole, 'lab_session:generate_otp')
      const existing = await requireActiveLabSession(deps, labSessionId, actor.requestId)
      if (!existing.isActive) {
        throw new ConflictError('OTP tidak dapat dibuat untuk sesi lab yang tidak aktif')
      }

      const otpConfig = deps.getOtpConfig()
      const ttlSeconds = input.otpLifetimeSeconds ?? otpConfig.defaultTtlSeconds
      if (ttlSeconds < otpConfig.minTtlSeconds || ttlSeconds > otpConfig.maxTtlSeconds) {
        throw new ValidationError(
          `Masa berlaku OTP harus berada di antara ${otpConfig.minTtlSeconds} dan ${otpConfig.maxTtlSeconds} detik`
        )
      }

      const now = deps.now()
      const plainOtp = await generateDistinctOtp(
        deps,
        existing.id,
        now,
        otpConfig.length,
        actor.requestId
      )
      const otpHash = await deps.hashSecret(plainOtp)
      const expiresAt = new Date(now.getTime() + ttlSeconds * 1000)

      await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.updateLabSession(
          existing.id,
          {
            accessGateCodeHash: otpHash,
            otpLifetimeSeconds: ttlSeconds,
            otpGeneratedAt: now,
            otpExpiresAt: expiresAt,
            updatedBy: actor.actorId
          },
          tx,
          actor.requestId ?? undefined
        )
        if (!saved) {
          throw new NotFoundError('Sesi lab tidak ditemukan')
        }
        await recordLabSessionAudit(deps, tx, actor, {
          action: 'lab_sessions.otp_generated',
          entityId: saved.id,
          beforeState: {
            hasOtpConfigured: existing.accessGateCodeHash !== null,
            otpExpiresAt: existing.otpExpiresAt ? existing.otpExpiresAt.toISOString() : null
          },
          afterState: {
            hasOtpConfigured: true,
            otpLifetimeSeconds: ttlSeconds,
            otpGeneratedAt: now.toISOString(),
            otpExpiresAt: expiresAt.toISOString()
          },
          reason: input.reason ?? null
        })
      })

      return {
        labSessionId: existing.id,
        code: existing.code,
        otp: plainOtp,
        otpLifetimeSeconds: ttlSeconds,
        otpGeneratedAt: now.toISOString(),
        otpExpiresAt: expiresAt.toISOString()
      }
    }
  }
}

export const labSessionsGateService = createLabSessionsGateService()
