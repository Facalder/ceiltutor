import { getEnv } from '@/server/env'
import { getPublicEnv } from '@/shared/env'

const SHUTDOWN_HOOK_SYMBOL = Symbol.for('ceiltutor.shutdown.registered')

function registerGracefulShutdown(): void {
  const state = globalThis as typeof globalThis & { [SHUTDOWN_HOOK_SYMBOL]?: boolean }
  if (state[SHUTDOWN_HOOK_SYMBOL]) {
    return
  }
  state[SHUTDOWN_HOOK_SYMBOL] = true

  const handleSignal = async () => {
    try {
      const { closeDbPool } = await import('@/server/db')
      await closeDbPool()
    } catch {
      return
    }
  }

  process.once('SIGTERM', () => {
    void handleSignal()
  })
  process.once('SIGINT', () => {
    void handleSignal()
  })
}

export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    getEnv()
    getPublicEnv()
    registerGracefulShutdown()
  }
}
