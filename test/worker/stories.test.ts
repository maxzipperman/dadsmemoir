import { env } from 'cloudflare:test'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { aiDefaults } from '../../src/worker/ai/client'
import { recordUsage } from '../../src/worker/db/usage'
import { getStory } from '../../src/worker/db/stories'
import { getConversation } from '../../src/worker/db/conversations'
import { getProfile } from '../../src/worker/db/profile'
import { themesForItem } from '../../src/worker/db/themes'

const post = (path: string, body: unknown = {}) => authedCall(path, { method: 'POST', body: JSON.stringify(body) })

async function conversationWithAnswers(answers: string[]) {
  aiDefaults.transport = async () => ({ text: 'And then?', inputTokens: 1, outputTokens: 1 })
  const { conversation } = await (await post('/api/conversations', { promptId: 1 })).json<any>()
  for (const a of answers) await post(`/api/conversations/${conversation.id}/answer`, { text: a })
  return conversation.id as string
}

beforeEach(async () => { for (const t of ['ai_usage', 'stories', 'messages', 'conversations', 'profile']) await env.DB.prepare(`DELETE FROM ${t}`).run() })
afterEach(() => { aiDefaults.transport = undefined })

describe('finishing a conversation', () => {
  it('stores a draft story with the helper\'s title', async () => {
    const id = await conversationWithAnswers(['We lived on Elm Street in Albany.', 'My father worked at the plant.'])
    aiDefaults.transport = async () => ({ text: '{"title":"Elm Street","text":"We lived on Elm Street in Albany. My father worked at the plant."}', inputTokens: 1, outputTokens: 1 })
    const { story } = await (await post(`/api/conversations/${id}/finish`)).json<any>()
    expect(story).toMatchObject({ title: 'Elm Street', status: 'draft', needsReview: false })
    expect((await getConversation(env.DB, id))?.storyId).toBe(story.id)
  })

  it('flags a story that adds things he did not say', async () => {
    const id = await conversationWithAnswers(['We lived on Elm Street.'])
    aiDefaults.transport = async () => ({ text: '{"title":"Home","text":"We lived on Elm Street, where my mother sang hymns every Sunday and the whole neighborhood gathered by the bakery."}', inputTokens: 1, outputTokens: 1 })
    const { story } = await (await post(`/api/conversations/${id}/finish`)).json<any>()
    expect(story.needsReview).toBe(true)
  })

  it('saves his raw answers when the helper is resting', async () => {
    const id = await conversationWithAnswers(['First answer.', 'Second answer.'])
    await recordUsage(env.DB, { month: new Date().toISOString().slice(0, 7), tier: 'large', purpose: 'x', inputTokens: 0, outputTokens: 0, costUsd: 99 })
    const { story } = await (await post(`/api/conversations/${id}/finish`)).json<any>()
    expect(story.text).toBe('First answer.\n\nSecond answer.')
    expect(story.title).toMatch(/^Untitled story/)
    expect(story.needsReview).toBe(false)
  })

  it('marking a story finished files it under topics and updates his profile', async () => {
    const id = await conversationWithAnswers(['We lived on Elm Street.'])
    aiDefaults.transport = async () => ({ text: '{"title":"Elm","text":"We lived on Elm Street."}', inputTokens: 1, outputTokens: 1 })
    const { story } = await (await post(`/api/conversations/${id}/finish`)).json<any>()
    aiDefaults.transport = async (p) => ({
      text: p.system.includes('private profile') ? '{"profile":"Lived on Elm Street."}' : '{"themes":["Growing Up"]}',
      inputTokens: 1, outputTokens: 1,
    })
    await authedCall(`/api/stories/${story.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'final' }) })
    expect((await getStory(env.DB, story.id))?.status).toBe('final')
    expect((await themesForItem(env.DB, 'story', story.id)).map((t) => t.name)).toEqual(['Growing Up'])
    expect(await getProfile(env.DB)).toBe('Lived on Elm Street.')
  })
})
