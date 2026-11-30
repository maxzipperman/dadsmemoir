import { env } from 'cloudflare:test'
import { afterEach, describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { normalizeUrlKey, decodeFacebookLink, capText, extractReadable, fetchDeps } from '../../src/worker/capture/extract'
import { aiDefaults } from '../../src/worker/ai/client'
import { listComments } from '../../src/worker/db/comments'

const realFetch = fetchDeps.fetch
afterEach(() => { fetchDeps.fetch = realFetch; aiDefaults.transport = undefined })

const post = (path: string, body: unknown) => authedCall(path, { method: 'POST', body: JSON.stringify(body) })
const quietAi = () => { aiDefaults.transport = async () => { throw new Error('no ai in this test') } }

describe('url helpers', () => {
  it('normalizes url keys', () => {
    expect(normalizeUrlKey('https://www.Example.com/a/?utm_source=x&fbclid=1#top')).toBe('example.com/a')
    expect(normalizeUrlKey('https://example.com/a?id=5&utm_medium=y')).toBe('example.com/a?id=5')
  })
  it('unwraps facebook outbound links', () => {
    expect(decodeFacebookLink('https://l.facebook.com/l.php?u=https%3A%2F%2Fnyt.com%2Fx&h=1')).toBe('https://nyt.com/x')
    expect(decodeFacebookLink('https://www.facebook.com/someone/posts/1')).toBeNull()
    expect(decodeFacebookLink('https://nyt.com/y')).toBe('https://nyt.com/y')
  })
  it('caps text', () => { expect(capText('x'.repeat(10), 4)).toBe('xxxx') })
  it('extracts readable text', () => {
    const html = '<html><head><title>Big News</title><meta property="og:site_name" content="The Paper"></head><body><nav>menu</nav><article><h1>Big News</h1><p>' + 'Words about the news. '.repeat(40) + '</p></article></body></html>'
    const r = extractReadable(html, 'https://paper.com/big')
    expect(r.title).toContain('Big News')
    expect(r.text).toContain('Words about the news.')
  })
})

describe('POST /api/articles/capture', () => {
  it('caps a huge page text at 60,000 characters', async () => {
    quietAi()
    const res = await post('/api/articles/capture', { url: 'https://big.com/1', title: 'Big', pageText: 'y'.repeat(200000) })
    expect(res.status).toBe(200)
    const { article } = await res.json<any>()
    expect(article.bodyText.length).toBe(60000)
  })

  it('saving the same article twice adds the new reaction to the same article', async () => {
    quietAi()
    const a = await (await post('/api/articles/capture', { url: 'https://www.same.com/x?utm_source=fb', title: 'Same', pageText: 'body', reaction: 'first' })).json<any>()
    const b = await (await post('/api/articles/capture', { url: 'https://same.com/x', title: 'Same', pageText: 'body', reaction: 'second' })).json<any>()
    expect(a.duplicate).toBe(false)
    expect(b.duplicate).toBe(true)
    expect(b.article.id).toBe(a.article.id)
    expect((await listComments(env.DB, a.article.id)).map((c) => c.text)).toEqual(['first', 'second'])
  })

  it('handles a Facebook share with a wrapped link even when the story fetch fails', async () => {
    quietAi()
    fetchDeps.fetch = async () => { throw new Error('offline') }
    const res = await post('/api/articles/capture', {
      url: 'https://www.facebook.com/jim/posts/123',
      title: 'Jim Beam - Look at this! | Facebook',
      selectionText: 'Jim Beam shared: Look at this!',
      links: ['https://www.facebook.com/jim', 'https://l.facebook.com/l.php?u=https%3A%2F%2Fnews.com%2Fstory&h=AT'],
    })
    expect(res.status).toBe(200)
    const { article } = await res.json<any>()
    expect(article.storyUrl).toBe('https://news.com/story')
    expect(article.sharedBy).toBe('Jim Beam')
    expect(article.postText).toContain('Look at this!')
    expect(article.bodyText ?? '').toBe('')
  })

  it('fetches the linked story for a Facebook share when it can', async () => {
    quietAi()
    fetchDeps.fetch = async () => new Response('<html><head><title>Story</title></head><body><article><p>' + 'The real story text. '.repeat(30) + '</p></article></body></html>', { headers: { 'Content-Type': 'text/html' } })
    const { article } = await (await post('/api/articles/capture', {
      url: 'https://www.facebook.com/jim/posts/456', title: 'Jim Beam | Facebook', selectionText: 'see',
      links: ['https://l.facebook.com/l.php?u=https%3A%2F%2Fnews.com%2Fother'],
    })).json<any>()
    expect(article.bodyText).toContain('The real story text.')
  })

  it('from-url fetches the page server-side', async () => {
    quietAi()
    fetchDeps.fetch = async () => new Response('<html><head><title>Pasted</title></head><body><article><p>' + 'Pasted page words. '.repeat(30) + '</p></article></body></html>')
    const res = await post('/api/articles/from-url', { url: 'https://pasted.com/a', reaction: 'hmm' })
    const { article } = await res.json<any>()
    expect(article.title).toContain('Pasted')
    expect(article.bodyText).toContain('Pasted page words.')
  })
})
