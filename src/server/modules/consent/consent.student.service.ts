import 'server-only'
import { ConflictError, ForbiddenError, isUniqueConstraintError } from '@/server/api/errors'
import { assertRolePermission } from '@/server/auth/permissions'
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
import { toStudentConsentProtocolDto } from './consent.mapper'
import type { ConsentActorContext } from './consent.types'

export function createConsentStudentService(customDeps?: Partial<ConsentServiceDeps>) {
  const deps: ConsentServiceDeps = {
    ...getDefaultConsentServiceDeps(),
    ...customDeps
  }

  return {
    async getActiveConsentForStudent(actor: ConsentActorContext): Promise<StudentActiveConsentDto> {
      assertRolePermission(actor.actorRole, 'consent:submit')
      const { protocol } = await resolveStudentEffectiveConsentContext(deps, {
        userId: actor.actorId,
        labSessionId: actor.labSessionId,
        requestId: actor.requestId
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
        protocol: toStudentConsentProtocolDto(protocol),
        hasAccepted: Boolean(existingRecord?.accepted),
        acceptedAt: existingRecord ? existingRecord.consentedAt.toISOString() : null
      }
    },

    async acceptConsent(
      actor: ConsentActorContext,
      input: AcceptConsentInput
    ): Promise<ConsentAcceptanceDto> {
      assertRolePermission(actor.actorRole, 'consent:submit')
      const { experimentGroup, protocol } = await resolveStudentEffectiveConsentContext(deps, {
        userId: actor.actorId,
        labSessionId: actor.labSessionId,
        requestId: actor.requestId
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
        return {
          protocolId: existingRecord.consentProtocolId ?? protocol.id,
          protocolVersion: existingRecord.protocolVersion,
          accepted: true,
          consentedAt: existingRecord.consentedAt.toISOString(),
          alreadyAccepted: true
        }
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
              ipAddress: actor.ipAddress,
              userAgent: actor.userAgent,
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

        return {
          protocolId: inserted.consentProtocolId ?? protocol.id,
          protocolVersion: inserted.protocolVersion,
          accepted: true,
          consentedAt: inserted.consentedAt.toISOString(),
          alreadyAccepted: false
        }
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
            return {
              protocolId: raced.consentProtocolId ?? protocol.id,
              protocolVersion: raced.protocolVersion,
              accepted: true,
              consentedAt: raced.consentedAt.toISOString(),
              alreadyAccepted: true
            }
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
      labSessionId: string | null
      requestId: string | null
    }): Promise<{ experimentGroup: ExperimentGroup; protocolVersion: string }> {
      const { experimentGroup, protocol } = await resolveStudentEffectiveConsentContext(
        deps,
        params
      )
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
