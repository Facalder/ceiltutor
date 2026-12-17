import { describe, expect, it } from 'vitest'
import { checkBackendPatternRules } from '../../scripts/backend-pattern-rules'

describe('backend pattern static rules', () => {
  it('accepts valid controller, service, repository, and audit-logs module layers', () => {
    const controller = [
      "import 'server-only'",
      "import { Hono } from 'hono'",
      "import { zValidator } from '@hono/zod-validator'",
      "import { zodValidationHook } from '@/server/api/async-handler'",
      "import { jsonOk } from '@/server/api/response'",
      "import { extractRequestActor, requireAuth, requirePermission } from '@/server/auth/session-guard'",
      "import { chatService } from './chat.service'",
      'export const chatController = new Hono()',
      'export const refs = { zValidator, zodValidationHook, jsonOk, extractRequestActor, requireAuth, requirePermission, chatService }'
    ].join('\n')

    const service = [
      "import 'server-only'",
      "import { NotFoundError } from '@/server/api/errors'",
      "import { getDb } from '@/server/db'",
      "import { chatRepository } from './chat.repository'",
      'export const chatService = { chatRepository, NotFoundError, getDb }'
    ].join('\n')

    const repository = [
      "import 'server-only'",
      "import { eq } from 'drizzle-orm'",
      "import { type DbExecutor, getDb } from '@/server/db'",
      "import { measureDbQuery } from '@/server/db/query-guard'",
      'export const chatRepository = { eq, measureDbQuery, getExec: (db: DbExecutor = getDb()) => db }'
    ].join('\n')

    const auditRepo = [
      "import 'server-only'",
      "import { auditLogs } from '@/server/db/schema'",
      'export const auditLogsRepository = { auditLogs }'
    ].join('\n')

    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.controller.ts', controller)
    ).toEqual([])
    expect(checkBackendPatternRules('src/server/modules/chat/chat.service.ts', service)).toEqual([])
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.repository.ts', repository)
    ).toEqual([])
    expect(
      checkBackendPatternRules('src/server/modules/audit-logs/audit-logs.repository.ts', auditRepo)
    ).toEqual([])
  })

  it('rejects forbidden cross-layer imports in controller, service, and repository', () => {
    const badController = [
      "import 'server-only'",
      "import { getDb } from '@/server/db'",
      "import { chatRepository } from './chat.repository'",
      'export const bad = { getDb, chatRepository }'
    ].join('\n')

    const badService = [
      "import 'server-only'",
      "import type { Context } from 'hono'",
      "import { jsonOk } from '@/server/api/response'",
      'export const bad = (c: Context) => jsonOk(c, {})'
    ].join('\n')

    const badRepository = [
      "import 'server-only'",
      "import { NotFoundError } from '@/server/api/errors'",
      "import { chatService } from './chat.service'",
      'export const bad = { NotFoundError, chatService }'
    ].join('\n')

    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.controller.ts', badController)
    ).toHaveLength(2)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.service.ts', badService)
    ).toHaveLength(2)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.repository.ts', badRepository)
    ).toHaveLength(2)
  })

  it('rejects direct process.env, server actions, client-to-server imports, and unisolated drivers', () => {
    const directEnv = "import 'server-only'\nexport const key = process.env.GEMINI_API_KEY"
    const serverAction = "'use server'\nexport async function submit() { return true }"
    const clientServerImport = "import { getEnv } from '@/server/env'\nexport const x = getEnv"
    const duplicatePool =
      "import 'server-only'\nimport { Pool } from '@neondatabase/serverless'\nexport const p = Pool"
    const unisolatedGenAi =
      "import 'server-only'\nimport { GoogleGenAI } from '@google/genai'\nexport const g = GoogleGenAI"
    const unisolatedAiSdk =
      "import 'server-only'\nimport { generateText } from 'ai'\nexport const fn = generateText"

    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.service.ts', directEnv)
    ).toHaveLength(1)
    expect(checkBackendPatternRules('src/features/chat/actions.ts', serverAction)).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/features/chat/api/chat.ts', clientServerImport)
    ).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.repository.ts', duplicatePool)
    ).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.service.ts', unisolatedGenAi)
    ).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.service.ts', unisolatedAiSdk)
    ).toHaveLength(1)
  })

  it('rejects hono/client, cross-module repository imports, direct auditLogs, and DI boilerplate', () => {
    const honoClient = "import { hc } from 'hono/client'\nexport const c = hc"
    const crossRepo =
      "import 'server-only'\nimport { configsPolicyRepository } from '@/server/modules/configs/configs.policy.repository'\nexport const r = configsPolicyRepository"
    const directAuditSchema =
      "import 'server-only'\nimport { auditLogs } from '@/server/db/schema'\nexport const a = auditLogs"
    const directAuditFile =
      "import 'server-only'\nimport { table } from '@/server/db/schema/audit-logs'\nexport const t = table"
    const badController = [
      "import 'server-only'",
      'export interface CreateBadControllerOptions { requirePermissionMiddleware?: unknown }',
      'function extractActor() { return null }',
      'export async function handler(c: { req: { json: () => Promise<unknown> } }) {',
      '  extractActor()',
      '  return await c.req.json()',
      '}'
    ].join('\n')
    const abstractIface =
      "import 'server-only'\nexport interface IChatRepository { save: () => void }\nexport interface IChatService { run: () => void }"

    expect(checkBackendPatternRules('src/features/chat/api/chat.ts', honoClient)).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.helpers.ts', crossRepo)
    ).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/users/users.repository.ts', directAuditSchema)
    ).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/tam/tam.repository.ts', directAuditFile)
    ).toHaveLength(1)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.controller.ts', badController)
    ).toHaveLength(3)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.types.ts', abstractIface)
    ).toHaveLength(2)
  })

  it('enforces dedicated *.types.ts files and pure-type rules in backend modules', () => {
    const validTypesFile = [
      "import 'server-only'",
      "import type { auditLogs } from '@/server/db/schema'",
      'export type AuditRow = typeof auditLogs.$inferSelect',
      'export interface AuditFilter { limit: number }'
    ].join('\n')

    const validColocatedController = [
      "import 'server-only'",
      "import { Hono } from 'hono'",
      'export interface CreateChatControllerOptions { prefix?: string }',
      'export const chatController = new Hono()'
    ].join('\n')

    const validColocatedService = [
      "import 'server-only'",
      'export interface ChatServiceDeps { now: () => Date }',
      'export const chatService = {}'
    ].join('\n')

    const badTypesRuntime = [
      "import 'server-only'",
      "import { Hono } from 'hono'",
      "import { eq } from 'drizzle-orm'",
      'export const helper = () => ({ Hono, eq })',
      'export interface ValidShape { id: string }'
    ].join('\n')

    const badInlineRepoType = [
      "import 'server-only'",
      'export interface ChatTurnRow { id: string }',
      'export type ChatTurnInput = { message: string }',
      'export const chatRepository = {}'
    ].join('\n')

    expect(
      checkBackendPatternRules('src/server/modules/audit-logs/audit-logs.types.ts', validTypesFile)
    ).toEqual([])
    expect(
      checkBackendPatternRules(
        'src/server/modules/chat/chat.controller.ts',
        validColocatedController
      )
    ).toEqual([])
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.service.ts', validColocatedService)
    ).toEqual([])
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.types.ts', badTypesRuntime)
    ).toHaveLength(4)
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.repository.ts', badInlineRepoType)
    ).toHaveLength(2)
  })
})
