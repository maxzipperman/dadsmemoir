import { env } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { aiDefaults, type Transport } from '../../src/worker/ai/client'
import { recordUsage } from '../../src/worker/db/usage'
import { createStory, updateStory } from '../../src/worker/db/stories'

const send = (method: string, path: string, body: unknown = {}) => authedCall(path, { method, body: JSON.stringify(body) })
afterEach(() => { aiDefaults.transport = undefined })

async function chapterWithStory() {
  const s = await createStory(env.DB, { title: 'Elm Street', text: 'We lived on Elm Street.', conversationId: null, needsReview: false })
  await updateStory(env.DB, s.id, { status: 'final' })
  const { chapter } = await (await send('POST', '/api/chapters', { title: 'Growing up' })).json<any>()
  await send('PUT', `/api/chapters/${chapter.id}/items`, { items: [{ kind: 'story', id: s.id }] })
  return { chapter, story: s }
}

describe('chapters', () => {
  it('keeps the old draft as a version before writing a new one', async () => {
    const { chapter } = await chapterWithStory()
    await send('PATCH', `/api/chapters/${chapter.id}`, { draftText: 'My own first draft.' })
    let seen = ''
    aiDefaults.transport = (async (p) => { seen = p.messages[0].content; return { text: 'Growing up\n\nWe lived on Elm Street.', inputTokens: 1, outputTokens: 1 } }) as Transport
    const { chapter: after } = await (await send('POST', `/api/chapters/${chapter.id}/draft`)).json<any>()
    expect(after.draftText).toBe('Growing up\n\nWe lived on Elm Street.')
    expect(seen).toContain('We lived on Elm Street.')
    const d = await (await authedCall(`/api/chapters/${chapter.id}`)).json<any>()
    expect(d.versions.map((v: any) => v.text)).toEqual(['My own first draft.'])
  })

  it('leaves the draft alone when the helper is resting', async () => {
    const { chapter } = await chapterWithStory()
    await send('PATCH', `/api/chapters/${chapter.id}`, { draftText: 'Keep me.' })
    await recordUsage(env.DB, { month: new Date().toISOString().slice(0, 7), tier: 'large', purpose: 'x', inputTokens: 0, outputTokens: 0, costUsd: 99 })
    const res = await send('POST', `/api/chapters/${chapter.id}/draft`)
    expect(await res.json()).toEqual({ error: 'ai_resting' })
    const d = await (await authedCall(`/api/chapters/${chapter.id}`)).json<any>()
    expect(d.chapter.draftText).toBe('Keep me.')
    await env.DB.prepare('DELETE FROM ai_usage').run()
  })

  it('keeps the order of items and of chapters', async () => {
    const a = await createStory(env.DB, { title: 'A', text: 'a', conversationId: null, needsReview: false })
    const b = await createStory(env.DB, { title: 'B', text: 'b', conversationId: null, needsReview: false })
    const { chapter } = await (await send('POST', '/api/chapters', { title: 'Order' })).json<any>()
    await send('PUT', `/api/chapters/${chapter.id}/items`, { items: [{ kind: 'story', id: b.id }, { kind: 'story', id: a.id }] })
    const d = await (await authedCall(`/api/chapters/${chapter.id}`)).json<any>()
    expect(d.items.map((i: any) => i.id)).toEqual([b.id, a.id])
    const { chapter: second } = await (await send('POST', '/api/chapters', { title: 'Second' })).json<any>()
    await send('PUT', '/api/chapters/order', { ids: [second.id, chapter.id] })
    const list = await (await authedCall('/api/chapters')).json<any>()
    const ids = list.items.map((c: any) => c.id)
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(chapter.id))
  })
})
