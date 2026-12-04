import { describe, expect, it } from 'vitest'
import { checkBackendPatternRules } from '../../scripts/backend-pattern-rules'

describe('backend pattern static rules', () => {
  it('accepts valid controller, service, and repository layers', () => {
    const controller = [
      "import 'server-only'",
      "import { Hono } from 'hono'",
      "import { zValidator } from '@hono/zod-validator'",
      "import { zodValidationHook } from '@/server/api/async-handler'",
      "import { jsonOk } from '@/server/api/response'",
      "import { chatService } from './chat.service'",
      'export const chatController = new Hono()'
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
      'export const chatRepository = { eq, getDb, measureDbQuery }',
      'export type ExecutorRef = DbExecutor'
    ].join('\n')

    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.controller.ts', controller)
    ).toEqual([])
    expect(checkBackendPatternRules('src/server/modules/chat/chat.service.ts', service)).toEqual([])
    expect(
      checkBackendPatternRules('src/server/modules/chat/chat.repository.ts', repository)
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
})
