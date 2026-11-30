import { env } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import { createArticle, findArticleByUrlKey, listArticles, softDeleteArticle, restoreArticle } from '../../src/worker/db/articles'
import { listRecentlyRemoved } from '../../src/worker/db/removed'
import { addComment } from '../../src/worker/db/comments'
import { indexItem, searchItems } from '../../src/worker/db/search'
import { saveSynthesis, latestSynthesis } from '../../src/worker/db/syntheses'
import { upsertThemeByName } from '../../src/worker/db/themes'
import { listPrompts } from '../../src/worker/db/prompts'
import { recordUsage, monthSpend } from '../../src/worker/db/usage'

const db = () => env.DB

const newArticle = (key: string) => ({
  url: `https://${key}/a`, urlKey: key, title: 'T', siteName: 'S', sharedBy: null,
  postText: null, storyUrl: null, bodyText: 'body',
})

describe('articles', () => {
  it('creates and finds by url key; duplicate key throws', async () => {
    const a = await createArticle(db(), newArticle('ex.com/a'))
    expect((await findArticleByUrlKey(db(), 'ex.com/a'))?.id).toBe(a.id)
    await expect(createArticle(db(), newArticle('ex.com/a'))).rejects.toThrow()
  })

  it('soft delete hides from list and shows in removed; restore brings back', async () => {
    const a = await createArticle(db(), newArticle('ex.com/del'))
    await softDeleteArticle(db(), a.id)
    expect((await listArticles(db(), { limit: 50, offset: 0 })).map((x) => x.id)).not.toContain(a.id)
    expect((await listRecentlyRemoved(db())).map((x) => x.id)).toContain(a.id)
    await restoreArticle(db(), a.id)
    expect((await listArticles(db(), { limit: 50, offset: 0 })).map((x) => x.id)).toContain(a.id)
  })
})

describe('search', () => {
  it('sanitizes hostile queries and finds comment text', async () => {
    const a = await createArticle(db(), newArticle('ex.com/s'))
    const c = await addComment(db(), a.id, 'My father joined the union at the plant')
    await indexItem(db(), 'comment', c.id, 'T', c.text)
    await expect(searchItems(db(), 'union OR "plant"; DROP', 10)).resolves.toBeDefined()
    const hits = await searchItems(db(), 'union', 10)
    expect(hits.some((h) => h.itemId === c.id && h.kind === 'comment')).toBe(true)
    expect(await searchItems(db(), '   ', 10)).toEqual([])
  })
})

describe('syntheses', () => {
  it('versions increase', async () => {
    const t = await upsertThemeByName(db(), 'Work')
    await saveSynthesis(db(), t.id, { paragraphs: [{ text: 'a', sources: [] }] })
    await saveSynthesis(db(), t.id, { paragraphs: [{ text: 'b', sources: [] }] })
    const latest = await latestSynthesis(db(), t.id)
    expect(latest?.version).toBe(2)
    expect(latest?.body.paragraphs[0].text).toBe('b')
  })
})

describe('prompts', () => {
  it('seeded with more than 150 prompts', async () => {
    expect((await listPrompts(db())).length).toBeGreaterThan(150)
  })
})

describe('usage', () => {
  it('sums only the given month', async () => {
    await recordUsage(db(), { month: '2026-12', tier: 'large', purpose: 't', inputTokens: 1, outputTokens: 1, costUsd: 1.5 })
    await recordUsage(db(), { month: '2026-12', tier: 'small', purpose: 't', inputTokens: 1, outputTokens: 1, costUsd: 0.25 })
    await recordUsage(db(), { month: '2027-01', tier: 'small', purpose: 't', inputTokens: 1, outputTokens: 1, costUsd: 9 })
    expect(await monthSpend(db(), '2026-12')).toBeCloseTo(1.75)
  })
})
