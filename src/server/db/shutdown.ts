import 'server-only'
import { closeDbPool } from '@/server/db'

const SHUTDOWN_HOOK_SYMBOL = Symbol.for('ceiltutor.shutdown.registered')

export function registerDbShutdownHooks(): void {
  const state = globalThis as typeof globalThis & { [SHUTDOWN_HOOK_SYMBOL]?: boolean }
  if (state[SHUTDOWN_HOOK_SYMBOL]) {
    return
  }
  state[SHUTDOWN_HOOK_SYMBOL] = true

  const handleSignal = async () => {
    try {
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
