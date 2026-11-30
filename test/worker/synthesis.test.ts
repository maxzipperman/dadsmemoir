import { env } from 'cloudflare:test'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { aiDefaults, type Transport } from '../../src/worker/ai/client'
import { createArticle } from '../../src/worker/db/articles'
import { addComment } from '../../src/worker/db/comments'
import { createStory, updateStory } from '../../src/worker/db/stories'
import { linkItemToTheme, upsertThemeByName } from '../../src/worker/db/themes'

const post = (path: string, body: unknown = {}) => authedCall(path, { method: 'POST', body: JSON.stringify(body) })

async function themeWithItems() {
  const theme = await upsertThemeByName(env.DB, `Work ${crypto.randomUUID().slice(0, 6)}`)
  const a = await createArticle(env.DB, { url: null, urlKey: null, title: 'Plant closes', siteName: null, sharedBy: null, postText: null, storyUrl: null, bodyText: 'x' })
  await linkItemToTheme(env.DB, theme.id, 'article', a.id)
  const c = await addComment(env.DB, a.id, 'Unions protected my father.')
  const s = await createStory(env.DB, { title: 'The plant', text: 'I worked summers at the plant.', conversationId: null, needsReview: false })
  await updateStory(env.DB, s.id, { status: 'final' })
  await linkItemToTheme(env.DB, theme.id, 'story', s.id)
  return { theme, article: a, comment: c, story: s }
}

let sent: string[] = []
beforeEach(() => { sent = [] })
afterEach(() => { aiDefaults.transport = undefined })

const replying = (text: string): Transport => async (p) => { sent.push(p.messages[0].content); return { text, inputTokens: 1, outputTokens: 1 } }

describe('synthesis', () => {
  it('keeps only paragraphs with real sources and maps labels to items', async () => {
    const { theme, comment, story } = await themeWithItems()
    aiDefaults.transport = replying(JSON.stringify({ paragraphs: [
      { text: 'I believe unions mattered.', sources: ['C1', 'S1'] },
      { text: 'Made-up claim.', sources: ['X9'] },
    ] }))
    const { synthesis } = await (await post(`/api/themes/${theme.id}/synthesize`)).json<any>()
    expect(synthesis.body.paragraphs).toEqual([{ text: 'I believe unions mattered.', sources: [`comment:${comment.id}`, `story:${story.id}`] }])
    expect(sent[0]).toContain('C1')
    expect(sent[0]).toContain('Unions protected my father.')
  })

  it('saves a new version each time', async () => {
    const { theme } = await themeWithItems()
    aiDefaults.transport = replying('{"paragraphs":[{"text":"a","sources":["C1"]}]}')
    await post(`/api/themes/${theme.id}/synthesize`)
    const { synthesis } = await (await post(`/api/themes/${theme.id}/synthesize`)).json<any>()
    expect(synthesis.version).toBe(2)
    const d = await (await authedCall(`/api/themes/${theme.id}`)).json<any>()
    expect(d.versions.map((v: any) => v.version)).toEqual([2, 1])
  })

  it('drops the oldest pieces when there is too much to send', async () => {
    const theme = await upsertThemeByName(env.DB, 'Long theme')
    const a = await createArticle(env.DB, { url: null, urlKey: null, title: 'Long', siteName: null, sharedBy: null, postText: null, storyUrl: null, bodyText: 'x' })
    await linkItemToTheme(env.DB, theme.id, 'article', a.id)
    await addComment(env.DB, a.id, `OLDEST ${'o'.repeat(5000)}`)
    await new Promise((r) => setTimeout(r, 5))
    for (let i = 0; i < 6; i++) { await addComment(env.DB, a.id, `newer${i} ${'n'.repeat(5000)}`); await new Promise((r) => setTimeout(r, 2)) }
    aiDefaults.transport = replying('{"paragraphs":[{"text":"a","sources":["C1"]}]}')
    await post(`/api/themes/${theme.id}/synthesize`)
    expect(sent[0].length).toBeLessThanOrEqual(26000)
    expect(sent[0]).not.toContain('OLDEST')
    expect(sent[0]).toContain('newer5')
  })

  it('renames and merges topics', async () => {
    const one = (await themeWithItems()).theme
    const two = (await themeWithItems()).theme
    await authedCall(`/api/themes/${one.id}`, { method: 'PATCH', body: JSON.stringify({ name: 'Working life' }) })
    await post(`/api/themes/${two.id}/merge`, { intoId: one.id })
    const { themes } = await (await authedCall('/api/themes')).json<any>()
    const merged = themes.find((t: any) => t.id === one.id)
    expect(merged).toMatchObject({ name: 'Working life', articleCount: 2, storyCount: 2 })
    expect(themes.find((t: any) => t.id === two.id)).toBeUndefined()
  })
})
