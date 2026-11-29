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
