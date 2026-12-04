import 'server-only'
import { ConflictError, NotFoundError, ValidationError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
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
  requireActiveLabSession
} from './lab-sessions.helpers'
import { toLabSessionDtoForRole } from './lab-sessions.mapper'
import type { LabSessionActorContext } from './lab-sessions.types'

export function createLabSessionsGateService(customDeps?: Partial<LabSessionsServiceDeps>) {
  const deps: LabSessionsServiceDeps = {
    ...getDefaultLabSessionsServiceDeps(),
    ...customDeps
  }

  return {
    async toggleLabSessionGate(
      actor: LabSessionActorContext,
      labSessionId: string,
      input: ToggleLabSessionGateInput
    ): Promise<LabSessionDto> {
      assertRolePermission(actor.actorRole, 'lab_session:manage_gate')
      const existing = await requireActiveLabSession(deps, labSessionId, actor.requestId)
      if (input.isGateOpen && !existing.isActive) {
        throw new ConflictError('Gerbang tidak dapat dibuka saat sesi lab berstatus nonaktif')
      }

      const updated = await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.updateLabSessionGate(
          existing.id,
          input.isGateOpen,
          actor.actorId,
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
      actor: LabSessionActorContext,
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

      const plainOtp = deps.generateNumericOtp(otpConfig.length)
      const otpHash = await deps.hashSecret(plainOtp)
      const now = deps.now()
      const expiresAt = new Date(now.getTime() + ttlSeconds * 1000)

      await deps.runInTransaction(async (tx) => {
        const saved = await deps.repository.updateLabSessionOtp(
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
