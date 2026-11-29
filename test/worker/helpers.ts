import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test'
import { app } from '../../src/worker/index'
import { createSession } from '../../src/worker/auth/sessions'

export type SentEmail = { to: unknown; subject: string; text?: string; html?: string }

export function fakeEmail() {
  const sent: SentEmail[] = []
  return { sent, binding: { send: async (m: any) => { sent.push(m); return { messageId: 'x' } } } }
}

export async function call(path: string, init: RequestInit = {}, envOverride: Record<string, unknown> = {}) {
  const ctx = createExecutionContext()
  const res = await app.request(`http://x${path}`, init, { ...env, ...envOverride }, ctx)
  await waitOnExecutionContext(ctx)
  return res
}

export async function authedCall(path: string, init: RequestInit = {}, envOverride: Record<string, unknown> = {}) {
  const token = await createSession(env.DB)
  const headers = new Headers(init.headers)
  headers.set('Cookie', `session=${token}`)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  return call(path, { ...init, headers }, envOverride)
}

export const json = (body: unknown): RequestInit => ({
  method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' },
})

/** Wraps D1 so any statement binding more than 100 values fails, as production D1 does. */
export function strictD1(db: D1Database): D1Database {
  const wrapStmt = (stmt: D1PreparedStatement): D1PreparedStatement =>
    new Proxy(stmt, {
      get(target, prop, recv) {
        if (prop === 'bind') {
          return (...args: unknown[]) => {
            if (args.length > 100) throw new Error(`D1_ERROR: too many SQL variables (${args.length})`)
            return wrapStmt(target.bind(...args))
          }
        }
        const v = Reflect.get(target, prop, recv)
        return typeof v === 'function' ? v.bind(target) : v
      },
    })
  return new Proxy(db, {
    get(target, prop, recv) {
      if (prop === 'prepare') return (sql: string) => wrapStmt(target.prepare(sql))
      const v = Reflect.get(target, prop, recv)
      return typeof v === 'function' ? v.bind(target) : v
    },
  })
}
