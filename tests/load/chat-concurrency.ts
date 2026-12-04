import 'dotenv/config'
import {
  type LoadAttemptResult,
  parseLoadConfig,
  runConcurrentBatch,
  summarizeLoadResults
} from './load-helpers'

async function executeHealthProbe(
  url: string,
  timeoutMs: number,
  index: number
): Promise<LoadAttemptResult> {
  const startedAt = performance.now()
  try {
    const response = await fetch(url, {
      method: 'GET',
      signal: AbortSignal.timeout(timeoutMs)
    })
    const durationMs = Math.round(performance.now() - startedAt)
    return {
      index,
      status: response.status,
      durationMs,
      ok: response.ok,
      rateLimited: response.status === 429,
      timedOut: response.status === 408,
      errorCode: response.ok ? null : `HTTP_${response.status}`
    }
  } catch (error) {
    const durationMs = Math.round(performance.now() - startedAt)
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return {
      index,
      status: timedOut ? 408 : 0,
      durationMs,
      ok: false,
      rateLimited: false,
      timedOut,
      errorCode: error instanceof Error ? error.name : 'FETCH_ERROR'
    }
  }
}

async function executeChatAttempt(
  url: string,
  origin: string,
  timeoutMs: number,
  index: number,
  target: { cookie: string; sessionId: string; message: string }
): Promise<LoadAttemptResult> {
  const startedAt = performance.now()
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: target.cookie,
        origin,
        'sec-fetch-site': 'same-origin'
      },
      body: JSON.stringify({
        sessionId: target.sessionId,
        message: `${target.message} [load-${index}]`
      }),
      signal: AbortSignal.timeout(timeoutMs)
    })
    const durationMs = Math.round(performance.now() - startedAt)
    return {
      index,
      status: response.status,
      durationMs,
      ok: response.ok,
      rateLimited: response.status === 429,
      timedOut: response.status === 408,
      errorCode: response.ok ? null : `HTTP_${response.status}`
    }
  } catch (error) {
    const durationMs = Math.round(performance.now() - startedAt)
    const timedOut = error instanceof Error && error.name === 'TimeoutError'
    return {
      index,
      status: timedOut ? 408 : 0,
      durationMs,
      ok: false,
      rateLimited: false,
      timedOut,
      errorCode: error instanceof Error ? error.name : 'FETCH_ERROR'
    }
  }
}

async function main(): Promise<void> {
  const config = parseLoadConfig(process.env)
  const chatUrl = `${config.baseOrigin}${config.apiPrefix}/chat`
  const healthUrl = `${config.baseOrigin}${config.apiPrefix}/health`

  const results = await runConcurrentBatch(config.concurrency, async (index) => {
    const target = config.sessions[index % Math.max(config.sessions.length, 1)]
    if (target) {
      return await executeChatAttempt(chatUrl, config.baseOrigin, config.timeoutMs, index, target)
    }
    return await executeHealthProbe(healthUrl, config.timeoutMs, index)
  })

  const summary = summarizeLoadResults(results)
  console.info(
    JSON.stringify({
      mode: config.sessions.length > 0 ? 'chat_concurrency' : 'health_concurrency',
      target: config.sessions.length > 0 ? chatUrl : healthUrl,
      summary
    })
  )

  if (summary.failedOther > 0) {
    process.exit(1)
  }
}

void main().catch((error: unknown) => {
  console.error('Load test gagal dijalankan:', error)
  process.exit(1)
})
