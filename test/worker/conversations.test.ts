import { env } from 'cloudflare:test'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { aiDefaults, type Transport } from '../../src/worker/ai/client'
import { recordUsage } from '../../src/worker/db/usage'
import { getConversation } from '../../src/worker/db/conversations'
import { createArticle } from '../../src/worker/db/articles'
import { addComment } from '../../src/worker/db/comments'

const post = (path: string, body: unknown = {}) => authedCall(path, { method: 'POST', body: JSON.stringify(body) })
let systems: string[] = []
const okAi: Transport = async (p) => { systems.push(p.system); return { text: 'What happened next?', inputTokens: 10, outputTokens: 10 } }

beforeEach(async () => {
  systems = []
  aiDefaults.transport = okAi
  for (const t of ['messages', 'conversations', 'ai_usage', 'comments', 'articles']) await env.DB.prepare(`DELETE FROM ${t}`).run()
})
afterEach(() => { aiDefaults.transport = undefined })

async function start(body: unknown = { promptId: 1 }) {
  const res = await post('/api/conversations', body)
  expect(res.status).toBe(200)
  return res.json<any>()
}

describe('conversations', () => {
  it('stores the opening question as the first partner message', async () => {
    const { conversation, question } = await start()
    const conv = await getConversation(env.DB, conversation.id)
    expect(conv!.messages[0]).toMatchObject({ role: 'partner', text: question })
  })

  it('saves his answer even when the helper fails', async () => {
    const { conversation } = await start()
    aiDefaults.transport = async () => { throw new Error('down') }
    const res = await post(`/api/conversations/${conversation.id}/answer`, { text: 'We lived on Elm Street.' })
    expect(await res.json()).toEqual({ error: 'ai_unavailable' })
    const conv = await getConversation(env.DB, conversation.id)
    expect(conv!.messages.map((m) => m.text)).toContain('We lived on Elm Street.')
  })

  it('saves his answer and rests when the budget is used up', async () => {
    const { conversation } = await start()
    await recordUsage(env.DB, { month: new Date().toISOString().slice(0, 7), tier: 'large', purpose: 'x', inputTokens: 0, outputTokens: 0, costUsd: 25 })
    const res = await post(`/api/conversations/${conversation.id}/answer`, { text: 'It was 1962.' })
    expect(await res.json()).toEqual({ error: 'ai_resting' })
    const conv = await getConversation(env.DB, conversation.id)
    expect(conv!.messages.at(-1)).toMatchObject({ role: 'him', text: 'It was 1962.' })
  })

  it('returns and stores the reply', async () => {
    const { conversation } = await start()
    const res = await post(`/api/conversations/${conversation.id}/answer`, { text: 'We lived on Elm Street.' })
    expect(await res.json()).toEqual({ reply: 'What happened next?' })
    const conv = await getConversation(env.DB, conversation.id)
    expect(conv!.messages.map((m) => m.role)).toEqual(['partner', 'him', 'partner'])
    expect(systems[0]).toContain('at most ONCE per topic')
  })

  it('adds the just-listen sentence after no-pushback is turned on', async () => {
    const { conversation } = await start()
    await post(`/api/conversations/${conversation.id}/no-pushback`, { on: true })
    await post(`/api/conversations/${conversation.id}/answer`, { text: 'Unions built this country.' })
    expect(systems.at(-1)).toContain('He has asked you to just listen today. Do not offer any counterpoints.')
  })

  it('seeds a new conversation from a recent reaction that has not been discussed', async () => {
    const a = await createArticle(env.DB, { url: 'https://n.com/z', urlKey: 'n.com/z', title: 'The plant closes', siteName: null, sharedBy: null, postText: null, storyUrl: null, bodyText: 'x' })
    await addComment(env.DB, a.id, 'This makes me angry. My father worked there.')
    const first = await start({})
    expect(first.conversation.seedKind).toBe('article')
    expect(first.conversation.seedRef).toBe(a.id)
    expect(first.question).toContain('The plant closes')
    const second = await start({})
    expect(second.conversation.seedKind).not.toBe('article')
  })

  it('asks something else on request', async () => {
    const { conversation, question } = await start()
    const res = await post(`/api/conversations/${conversation.id}/another`)
    const { question: next } = await res.json<any>()
    expect(next).toBeTruthy()
    expect(next).not.toBe(question)
  })
})
