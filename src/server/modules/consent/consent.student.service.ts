import 'server-only'
import { ConflictError, ForbiddenError, isUniqueConstraintError } from '@/server/api/errors'
import { assertRolePermission, type RequestActorContext } from '@/server/auth/permissions'
import type {
  AcceptConsentInput,
  ConsentAcceptanceDto,
  StudentActiveConsentDto
} from '@/shared/consent'
import type { ExperimentGroup } from '@/shared/constants'
import {
  type ConsentServiceDeps,
  getDefaultConsentServiceDeps,
  resolveStudentEffectiveConsentContext
} from './consent.helpers'
import type { ConsentRecordRow } from './consent.types'

function toConsentAcceptanceDto(
  row: ConsentRecordRow,
  fallbackProtocolId: string,
  alreadyAccepted: boolean
): ConsentAcceptanceDto {
  return {
    protocolId: row.consentProtocolId ?? fallbackProtocolId,
    protocolVersion: row.protocolVersion,
    accepted: true,
    consentedAt: row.consentedAt.toISOString(),
    alreadyAccepted
  }
}

export function createConsentStudentService(customDeps?: Partial<ConsentServiceDeps>) {
  const deps: ConsentServiceDeps = {
    ...getDefaultConsentServiceDeps(),
    ...customDeps
  }

  return {
    async getActiveConsentForStudent(actor: RequestActorContext): Promise<StudentActiveConsentDto> {
      assertRolePermission(actor.actorRole, 'consent:submit')
      const { protocol } = await resolveStudentEffectiveConsentContext(deps, {
        userId: actor.actorId,
        labSessionId: actor.labSessionId ?? null,
        requestId: actor.requestId ?? null
      })

      const existingRecord = await deps.recordsRepository.findConsentRecordByUserAndVersion(
        actor.actorId,
        protocol.version,
        undefined,
        actor.requestId ?? undefined,
        protocol.id
      )

      if (!existingRecord) {
        await deps.recordActivityEvent({
          userId: actor.actorId,
          eventType: 'consent_viewed',
          metadata: { protocolVersion: protocol.version },
          requestId: actor.requestId,
          occurredAt: deps.now()
        })
      }

      return {
        protocol,
        hasAccepted: Boolean(existingRecord?.accepted),
        acceptedAt: existingRecord ? existingRecord.consentedAt.toISOString() : null
      }
    },

    async acceptConsent(
      actor: RequestActorContext,
      input: AcceptConsentInput
    ): Promise<ConsentAcceptanceDto> {
      assertRolePermission(actor.actorRole, 'consent:submit')
      const { experimentGroup, protocol } = await resolveStudentEffectiveConsentContext(deps, {
        userId: actor.actorId,
        labSessionId: actor.labSessionId ?? null,
        requestId: actor.requestId ?? null
      })

      if (input.protocolId !== protocol.id) {
        throw new ConflictError(
          'Versi protokol informed consent telah diperbarui. Silakan muat ulang halaman.'
        )
      }

      const existingRecord = await deps.recordsRepository.findConsentRecordByUserAndVersion(
        actor.actorId,
        protocol.version,
        undefined,
        actor.requestId ?? undefined,
        protocol.id
      )
      if (existingRecord) {
        return toConsentAcceptanceDto(existingRecord, protocol.id, true)
      }

      const now = deps.now()
      try {
        const inserted = await deps.runInTransaction(async (tx) => {
          const created = await deps.recordsRepository.insertConsentRecord(
            {
              userId: actor.actorId,
              consentProtocolId: protocol.id,
              protocolVersion: protocol.version,
              experimentGroupSnapshot: experimentGroup,
              ipAddress: actor.ipAddress ?? null,
              userAgent: actor.userAgent ?? null,
              consentedAt: now
            },
            tx,
            actor.requestId ?? undefined
          )
          await deps.recordActivityEvent(
            {
              userId: actor.actorId,
              eventType: 'consent_accepted',
              metadata: { protocolVersion: protocol.version },
              requestId: actor.requestId,
              occurredAt: now
            },
            tx
          )
          return created
        })

        return toConsentAcceptanceDto(inserted, protocol.id, false)
      } catch (error) {
        if (isUniqueConstraintError(error)) {
          const raced = await deps.recordsRepository.findConsentRecordByUserAndVersion(
            actor.actorId,
            protocol.version,
            undefined,
            actor.requestId ?? undefined,
            protocol.id
          )
          if (raced) {
            return toConsentAcceptanceDto(raced, protocol.id, true)
          }
          throw new ConflictError(
            'Versi protokol consent yang sama sudah pernah disetujui sebelumnya'
          )
        }
        throw error
      }
    },

    async assertStudentHasAcceptedConsent(params: {
      userId: string
      labSessionId?: string | null
      requestId?: string | null
    }): Promise<{ experimentGroup: ExperimentGroup; protocolVersion: string }> {
      const { experimentGroup, protocol } = await resolveStudentEffectiveConsentContext(deps, {
        userId: params.userId,
        labSessionId: params.labSessionId ?? null,
        requestId: params.requestId ?? null
      })
      const record = await deps.recordsRepository.findConsentRecordByUserAndVersion(
        params.userId,
        protocol.version,
        undefined,
        params.requestId ?? undefined,
        protocol.id
      )
      if (!record || !record.accepted) {
        throw new ForbiddenError('Anda wajib menyetujui informed consent sebelum melanjutkan')
      }
      return { experimentGroup, protocolVersion: protocol.version }
    }
  }
}

export const consentStudentService = createConsentStudentService()
