import { env } from 'cloudflare:test'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { callClaude, callClaudeJson, BudgetExhaustedError, AiUnavailableError, type Transport } from '../../src/worker/ai/client'
import { recordUsage, monthSpend } from '../../src/worker/db/usage'

const now = () => new Date('2026-12-15T12:00:00Z')
const req = { tier: 'large' as const, purpose: 'test', system: 'sys', messages: [{ role: 'user' as const, content: 'hi' }], maxTokens: 50 }

// 1000 in, 1000 out on large = 1000/1e6*3 + 1000/1e6*15 = 0.018
const okTransport: Transport = async () => ({ text: 'hello', inputTokens: 1000, outputTokens: 1000 })

describe('callClaude', () => {
  beforeEach(async () => { await env.DB.prepare('DELETE FROM ai_usage').run() })

  it('stops calling once the monthly budget is used', async () => {
    await recordUsage(env.DB, { month: '2026-12', tier: 'large', purpose: 'x', inputTokens: 0, outputTokens: 0, costUsd: 19.99 })
    const r = await callClaude(env, req, { transport: okTransport, now })
    expect(r.text).toBe('hello')
    const t = vi.fn(okTransport)
    await expect(callClaude(env, req, { transport: t, now })).rejects.toBeInstanceOf(BudgetExhaustedError)
    expect(t).not.toHaveBeenCalled()
  })

  it('records cost with the tier prices', async () => {
    const r = await callClaude(env, req, { transport: okTransport, now })
    expect(r.costUsd).toBeCloseTo(0.018)
    await callClaude(env, { ...req, tier: 'small' }, { transport: okTransport, now })
    // small: 1000/1e6*1 + 1000/1e6*5 = 0.006
    expect(await monthSpend(env.DB, '2026-12')).toBeCloseTo(0.024)
  })

  it('passes the right model for each tier', async () => {
    const t = vi.fn(okTransport)
    await callClaude(env, { ...req, tier: 'small' }, { transport: t, now })
    expect(t.mock.calls[0][0].model).toBe('test-small')
  })

  it('wraps transport failures as AiUnavailableError', async () => {
    const bad: Transport = async () => { throw new Error('boom') }
    await expect(callClaude(env, req, { transport: bad, now })).rejects.toBeInstanceOf(AiUnavailableError)
  })

  it('leaves room for thinking and sets effort (low by default on the small tier)', async () => {
    const t = vi.fn(okTransport)
    await callClaude(env, { ...req, tier: 'small', maxTokens: 300 }, { transport: t, now })
    await callClaude(env, { ...req, tier: 'large', maxTokens: 300, effort: 'medium' }, { transport: t, now })
    expect(t.mock.calls[0][0].max_tokens).toBeGreaterThanOrEqual(2048)
    expect(t.mock.calls[0][0].effort).toBe('low')
    expect(t.mock.calls[1][0].effort).toBe('medium')
  })

  it('treats an empty reply (for example a declined request) as unavailable', async () => {
    const empty: Transport = async () => ({ text: '   ', inputTokens: 5, outputTokens: 0 })
    await expect(callClaude(env, req, { transport: empty, now })).rejects.toBeInstanceOf(AiUnavailableError)
  })

  it('defaults the budget to $20 when unset', async () => {
    await recordUsage(env.DB, { month: '2026-12', tier: 'large', purpose: 'x', inputTokens: 0, outputTokens: 0, costUsd: 20 })
    const e = { ...env, MONTHLY_BUDGET_USD: undefined as unknown as string }
    await expect(callClaude(e, req, { transport: okTransport, now })).rejects.toBeInstanceOf(BudgetExhaustedError)
  })
})

describe('callClaudeJson', () => {
  beforeEach(async () => { await env.DB.prepare('DELETE FROM ai_usage').run() })

  it('retries once after an unparseable reply', async () => {
    const replies = ['not json at all', 'Sure! {"summary":"ok","themes":["Work"]} done']
    const t: Transport = async () => ({ text: replies.shift()!, inputTokens: 1, outputTokens: 1 })
    const isOk = (x: unknown): x is { summary: string } => typeof (x as any)?.summary === 'string'
    const r = await callClaudeJson(env, req, isOk, { transport: t, now })
    expect(r.summary).toBe('ok')
  })

  it('gives up after the retry fails too', async () => {
    const t: Transport = async () => ({ text: 'nope', inputTokens: 1, outputTokens: 1 })
    const isOk = (x: unknown): x is object => !!x
    await expect(callClaudeJson(env, req, isOk, { transport: t, now })).rejects.toBeInstanceOf(AiUnavailableError)
  })
})
