import { env } from 'cloudflare:test'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { aiDefaults } from '../../src/worker/ai/client'
import { upsertThemeByName, linkItemToTheme } from '../../src/worker/db/themes'

const post = (path: string, body: unknown) => authedCall(path, { method: 'POST', body: JSON.stringify(body) })
const get = async (path: string) => (await authedCall(path)).json<any>()

async function save(n: string | number, reaction?: string) {
  const res = await post('/api/articles/capture', { url: `https://site.com/${n}`, title: `Article ${n}`, pageText: `text ${n}`, reaction })
  return (await res.json<any>()).article
}

beforeEach(async () => {
  aiDefaults.transport = async () => { throw new Error('no ai') }
  for (const t of ['comments', 'item_themes', 'articles', 'search_index', 'themes']) await env.DB.prepare(`DELETE FROM ${t}`).run()
})
afterEach(() => { aiDefaults.transport = undefined })

describe('article library routes', () => {
  it('filters by theme', async () => {
    const a = await save(1)
    await save(2)
    const theme = await upsertThemeByName(env.DB, 'Work')
    await linkItemToTheme(env.DB, theme.id, 'article', a.id)
    const d = await get(`/api/articles?theme=${theme.id}`)
    expect(d.items.map((x: any) => x.id)).toEqual([a.id])
    expect(d.themes).toEqual([{ id: theme.id, name: 'Work', count: 1 }])
  })

  it('finds an article through its comment text', async () => {
    const a = await save('u', 'My father was a union man')
    await save('other', 'nothing related')
    const d = await get('/api/articles?q=union')
    expect(d.items.map((x: any) => x.id)).toEqual([a.id])
  })

  it('removes and restores an article', async () => {
    const a = await save('del')
    expect((await authedCall(`/api/articles/${a.id}`, { method: 'DELETE' })).status).toBe(200)
    expect((await get('/api/articles')).items).toHaveLength(0)
    expect((await get('/api/removed')).items.map((x: any) => x.id)).toContain(a.id)
    await post('/api/restore', { kind: 'article', id: a.id })
    expect((await get('/api/articles')).items.map((x: any) => x.id)).toEqual([a.id])
  })

  it('pages 20 at a time', async () => {
    for (let i = 0; i < 21; i++) await save(`p${i}`)
    expect((await get('/api/articles?page=1')).items).toHaveLength(20)
    const p2 = await get('/api/articles?page=2')
    expect(p2.items).toHaveLength(1)
    expect(p2.items[0].title).toBe('Article p0')
  })

  it('adds, edits and lists comments oldest first', async () => {
    const a = await save('c', 'first thought')
    const c = await (await post(`/api/articles/${a.id}/comments`, { text: 'second thought' })).json<any>()
    await authedCall(`/api/comments/${c.comment.id}`, { method: 'PATCH', body: JSON.stringify({ text: 'second thought, edited' }) })
    const d = await get(`/api/articles/${a.id}`)
    expect(d.comments.map((x: any) => x.text)).toEqual(['first thought', 'second thought, edited'])
  })

  it('lists recent items for the home screen', async () => {
    const a = await save('r', 'hello')
    const d = await get('/api/recent')
    expect(d.items[0]).toMatchObject({ kind: 'article', id: a.id, title: 'Article r' })
    expect(d.items[0].note).toMatch(/thought/)
  })
})
