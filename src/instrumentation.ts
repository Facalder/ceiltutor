import { getEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    getEnv()
    getPublicEnv()
    const { registerDbShutdownHooks } = await import('@/server/db/shutdown')
    registerDbShutdownHooks()
  }
}
