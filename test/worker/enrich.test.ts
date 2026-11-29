import { env } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import { enrichArticle } from '../../src/worker/ai/enrich'
import { createArticle, getArticle } from '../../src/worker/db/articles'
import { addComment } from '../../src/worker/db/comments'
import { upsertThemeByName, themesForItem, listThemeNames } from '../../src/worker/db/themes'

describe('enrichArticle', () => {
  it('reuses an existing theme case-insensitively and sets the summary', async () => {
    const existing = await upsertThemeByName(env.DB, 'unions and work')
    const a = await createArticle(env.DB, { url: 'https://u.com', urlKey: 'u.com', title: 'Strike', siteName: null, sharedBy: null, postText: null, storyUrl: null, bodyText: 'Workers strike.' })
    await addComment(env.DB, a.id, 'My dad was a union man.')
    let sentSystem = ''
    let sentUser = ''
    await enrichArticle(env, a.id, {
      transport: async (p) => {
        sentSystem = p.system
        sentUser = p.messages[0].content
        return { text: '{"summary":"About a strike.","themes":["Unions and Work"]}', inputTokens: 10, outputTokens: 10 }
      },
    })
    expect(sentUser).toContain('My dad was a union man.')
    expect(sentUser).toContain('unions and work')
    expect(sentSystem).toContain('existing topic names')
    expect((await getArticle(env.DB, a.id))?.summary).toBe('About a strike.')
    expect((await themesForItem(env.DB, 'article', a.id)).map((t) => t.id)).toEqual([existing.id])
    expect((await listThemeNames(env.DB)).filter((n) => n.toLowerCase() === 'unions and work')).toHaveLength(1)
  })

  it('swallows AI failures', async () => {
    const a = await createArticle(env.DB, { url: null, urlKey: null, title: 'X', siteName: null, sharedBy: null, postText: null, storyUrl: null, bodyText: 'x' })
    await expect(enrichArticle(env, a.id, { transport: async () => { throw new Error('down') } })).resolves.toBeUndefined()
  })
})
