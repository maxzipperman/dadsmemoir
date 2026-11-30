import type { Context } from 'hono'

/** Runs work after the response is sent, when the runtime gives us an execution context. */
export function runInBackground(c: Context, work: Promise<unknown>): void {
  try {
    c.executionCtx.waitUntil(work)
  } catch {
    work.catch(() => {})
  }
}
