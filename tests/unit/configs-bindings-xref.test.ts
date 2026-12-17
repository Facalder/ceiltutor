import { describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

import { NotFoundError } from '@/server/api/errors'
import type { RequestActorContext } from '@/server/auth/permissions'
import { createConfigsBindingsService } from '@/server/modules/configs/configs.bindings.service'
import { createConfigBindingSchema } from '@/shared/configs'

const ADMIN_ACTOR: RequestActorContext = {
  actorId: '11111111-1111-4111-8111-111111111111',
  actorRole: 'admin',
  requestId: 'req-xref-1',
  ipAddress: '127.0.0.1',
  userAgent: 'vitest'
}

const VALID_ID = '22222222-2222-4222-8222-222222222222'
const MISSING_ID = '33333333-3333-4333-8333-333333333333'

describe('configs bindings cross-reference validation', () => {
  it('rejects missing referenced prompt, llm, tam, consent, or scope target records', async () => {
    const existsActiveReference = vi.fn(async (_kind: string, id: string) => id === VALID_ID)
    const service = createConfigsBindingsService({
      policyRepository: {
        findPolicyConfigById: vi.fn(async () => null)
      } as never,
      bindingsRepository: {
        existsActiveReference,
        insertConfigBinding: vi.fn(async (input) => ({
          ...input,
          id: VALID_ID,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date()
        })),
        findConfigBindingById: vi.fn(async () => ({
          id: VALID_ID,
          name: 'Cohort Binding',
          scopeType: 'cohort',
          scopeTargetId: VALID_ID,
          targetCondition: null,
          policyConfigId: null,
          promptConfigId: null,
          llmConfigId: null,
          tamInstrumentId: null,
          consentProtocolId: null,
          extraOverrides: null,
          priority: 1,
          isActive: true,
          deletedAt: null,
          createdAt: new Date(),
          updatedAt: new Date()
        })),
        updateConfigBinding: vi.fn(async (_id, patch) => patch)
      } as never,
      runInTransaction: async (fn) => await fn({} as never),
      recordAuditLog: vi.fn(async () => {}),
      cacheOps: {
        setCache: vi.fn(async () => {}),
        getCache: async <T>() => 'v1' as T,
        newVersionToken: () => 'v2'
      }
    })

    await expect(
      service.createConfigBinding(
        ADMIN_ACTOR,
        createConfigBindingSchema.parse({
          name: 'Bad Prompt Ref',
          scopeType: 'global',
          scopeTargetId: null,
          promptConfigId: MISSING_ID
        })
      )
    ).rejects.toThrow(NotFoundError)

    await expect(
      service.createConfigBinding(
        ADMIN_ACTOR,
        createConfigBindingSchema.parse({
          name: 'Bad Cohort Ref',
          scopeType: 'cohort',
          scopeTargetId: MISSING_ID
        })
      )
    ).rejects.toThrow(NotFoundError)

    await expect(
      service.updateConfigBinding(ADMIN_ACTOR, VALID_ID, {
        tamInstrumentId: MISSING_ID
      })
    ).rejects.toThrow(NotFoundError)
  })
})
