import { env } from 'cloudflare:test'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { authedCall, call, fakeEmail, strictD1 } from './helpers'
import { aiDefaults, BudgetExhaustedError, callClaude } from '../../src/worker/ai/client'
import { createArticle } from '../../src/worker/db/articles'
import { addComment } from '../../src/worker/db/comments'
import { createConversation, addMessage } from '../../src/worker/db/conversations'
import { indexItem } from '../../src/worker/db/search'

const post = (path: string, body: unknown = {}, envOverride = {}) => authedCall(path, { method: 'POST', body: JSON.stringify(body) }, envOverride)
afterEach(() => { aiDefaults.transport = undefined })

describe('D1 100-variable limit', () => {
  it('starting a conversation works after more than 100 earlier conversations', async () => {
    aiDefaults.transport = async () => { throw new Error('no ai') }
    for (let i = 0; i < 110; i++) {
      await createConversation(env.DB, { kind: 'article', ref: `art-${i}`, openingQuestion: 'q' })
      await createConversation(env.DB, { kind: 'prompt', ref: String(i + 1), openingQuestion: 'q' })
    }
    const res = await post('/api/conversations', {}, { DB: strictD1(env.DB) })
    expect(res.status).toBe(200)
  })

  it('article search works when more than 100 articles match', async () => {
    aiDefaults.transport = async () => { throw new Error('no ai') }
    for (let i = 0; i < 105; i++) {
      const a = await createArticle(env.DB, { url: null, urlKey: `many/${i}`, title: `Mill ${i}`, siteName: null, sharedBy: null, postText: null, storyUrl: null, bodyText: 'the mill' })
      await indexItem(env.DB, 'article', a.id, a.title, 'the mill')
    }
    const res = await authedCall('/api/articles?q=mill', {}, { DB: strictD1(env.DB) })
    expect(res.status).toBe(200)
    const d = await res.json<any>()
    expect(d.items).toHaveLength(20)
    expect(d.hasMore).toBe(true)
  })
})

describe('unfinished conversations', () => {
  beforeEach(async () => { for (const t of ['messages', 'conversations']) await env.DB.prepare(`DELETE FROM ${t}`).run() })

  it('offers the latest unfinished conversation that has his answers', async () => {
    const empty = await createConversation(env.DB, { kind: 'open', ref: null, openingQuestion: 'unanswered' })
    const c = await createConversation(env.DB, { kind: 'open', ref: null, openingQuestion: 'Where did you grow up?' })
    await addMessage(env.DB, c.id, 'him', 'Albany.')
    const d = await (await authedCall('/api/conversations/unfinished')).json<any>()
    expect(d.conversation.id).toBe(c.id)
    expect(d.conversation.messages.map((m: any) => m.text)).toEqual(['Where did you grow up?', 'Albany.'])
    expect(d.conversation.id).not.toBe(empty.id)
    const recent = await (await authedCall('/api/recent')).json<any>()
    expect(recent.items.some((r: any) => r.kind === 'conversation' && r.id === c.id)).toBe(true)
  })
})

describe('budget safety', () => {
  it('refuses to call the helper when prices are missing, so the cap cannot be bypassed', async () => {
    const e = { ...env, PRICE_LARGE_IN: '', PRICE_LARGE_OUT: '$15' }
    let called = false
    await expect(callClaude(e, { tier: 'large', purpose: 't', system: 's', messages: [{ role: 'user', content: 'x' }], maxTokens: 10 }, {
      transport: async () => { called = true; return { text: 'x', inputTokens: 1, outputTokens: 1 } },
    })).rejects.toBeInstanceOf(BudgetExhaustedError)
    expect(called).toBe(false)
  })
})

describe('sign-in code flooding', () => {
  beforeEach(async () => { await env.DB.prepare('DELETE FROM login_codes').run() })

  it('limits each address to 3 code emails an hour without blocking him elsewhere', async () => {
    const mail = fakeEmail()
    const from = (ip: string) => call('/api/auth/send-code', { method: 'POST', headers: { 'CF-Connecting-IP': ip } }, { EMAIL: mail.binding })
    for (let i = 0; i < 3; i++) expect((await from('6.6.6.6')).status).toBe(200)
    expect((await from('6.6.6.6')).status).toBe(429)
    expect((await from('1.2.3.4')).status).toBe(200)
  })
})
