import { Hono } from 'hono'
import type { AppBindings, Env } from '../env'
import type { Article } from '../../shared/types'
import { createArticle, findArticleByUrlKey, getArticle, listArticles, softDeleteArticle, touchArticle } from '../db/articles'
import { addComment, getComment, listComments, softDeleteComment, updateComment } from '../db/comments'
import { indexItem, removeFromIndex, searchItems } from '../db/search'
import { listThemesWithCounts, themesForItem } from '../db/themes'
import { enrichArticle } from '../ai/enrich'
import { runInBackground } from '../background'
import { capText, decodeFacebookLink, fetchReadable, isFacebookUrl, normalizeUrlKey, sharedByFromTitle } from '../capture/extract'

export const articleRoutes = new Hono<AppBindings>()

export interface CaptureInput {
  url: string
  title?: string
  siteName?: string
  selectionText?: string
  pageText?: string
  links?: string[]
  reaction?: string
  serverFetch?: boolean
}

const clean = (s: string | undefined) => (s ?? '').replace(/\u0000/g, '').trim()

export async function indexArticle(env: Env, a: Article): Promise<void> {
  const body = [a.summary, a.postText, a.bodyText].filter(Boolean).join('\n').slice(0, 20000)
  await indexItem(env.DB, 'article', a.id, a.title, body)
}

export async function addReaction(env: Env, article: Article, text: string) {
  const c = await addComment(env.DB, article.id, text)
  await indexItem(env.DB, 'comment', c.id, article.title, text)
  return c
}

async function capture(env: Env, input: CaptureInput): Promise<{ article: Article; duplicate: boolean; isNew: boolean }> {
  const url = clean(input.url)
  const urlKey = url ? normalizeUrlKey(url) : null
  const reaction = clean(input.reaction)
  if (urlKey) {
    const existing = await findArticleByUrlKey(env.DB, urlKey)
    if (existing) {
      if (reaction) await addReaction(env, existing, reaction)
      else await touchArticle(env.DB, existing.id)
      return { article: existing, duplicate: true, isNew: false }
    }
  }

  const selection = capText(clean(input.selectionText))
  const pageText = capText(clean(input.pageText))
  let title = clean(input.title)
  let siteName = clean(input.siteName) || null
  let sharedBy: string | null = null
  let postText: string | null = null
  let storyUrl: string | null = null
  let bodyText = ''

  if (url && isFacebookUrl(url)) {
    sharedBy = sharedByFromTitle(title)
    postText = selection || pageText || null
    storyUrl = (input.links ?? []).map(decodeFacebookLink).find((l): l is string => !!l) ?? null
    siteName = 'Facebook'
    if (storyUrl) {
      const story = await fetchReadable(storyUrl)
      if (story) {
        bodyText = story.text
        if (story.title) title = story.title
      }
    }
  } else {
    bodyText = selection || pageText
    if ((!bodyText || input.serverFetch) && url) {
      const page = await fetchReadable(url)
      if (page) {
        bodyText = bodyText || page.text
        title = title || page.title
        siteName = siteName || page.siteName || null
      }
    }
  }
  if (!siteName && url) {
    try { siteName = new URL(url).hostname.replace(/^www\./, '') } catch { /* ignore */ }
  }

  let article: Article
  try {
    article = await createArticle(env.DB, {
      url: url || null, urlKey, title: (title || url || 'Untitled article').slice(0, 300), siteName, sharedBy,
      postText: postText ? capText(postText) : null, storyUrl, bodyText: capText(bodyText),
    })
  } catch (e) {
    // Saved twice at the same moment: fall back to the one that won.
    const again = urlKey ? await findArticleByUrlKey(env.DB, urlKey) : null
    if (!again) throw e
    if (reaction) await addReaction(env, again, reaction)
    return { article: again, duplicate: true, isNew: false }
  }
  await indexArticle(env, article)
  if (reaction) await addReaction(env, article, reaction)
  return { article, duplicate: false, isNew: true }
}

articleRoutes.post('/articles/capture', async (c) => {
  const input = await c.req.json<CaptureInput>().catch(() => null)
  if (!input || typeof input.url !== 'string') return c.json({ error: 'bad_request' }, 400)
  const out = await capture(c.env, input)
  if (out.isNew) runInBackground(c, enrichArticle(c.env, out.article.id))
  return c.json({ article: out.article, duplicate: out.duplicate })
})

articleRoutes.post('/articles/from-url', async (c) => {
  const input = await c.req.json<{ url?: string; reaction?: string }>().catch(() => null)
  const url = clean(input?.url)
  if (!/^https?:\/\//i.test(url)) return c.json({ error: 'bad_url' }, 400)
  const out = await capture(c.env, { url, reaction: input?.reaction, serverFetch: true })
  if (out.isNew) runInBackground(c, enrichArticle(c.env, out.article.id))
  return c.json({ article: out.article, duplicate: out.duplicate })
})

const PAGE_SIZE = 20

articleRoutes.get('/articles', async (c) => {
  const themeId = c.req.query('theme') || undefined
  const q = (c.req.query('q') ?? '').trim()
  const page = Math.max(1, Number(c.req.query('page') ?? 1) || 1)
  let ids: string[] | undefined
  if (q) {
    const hits = await searchItems(c.env.DB, q, 200)
    const found = new Set<string>()
    for (const h of hits) {
      if (h.kind === 'article') found.add(h.itemId)
      else if (h.kind === 'comment') {
        const cm = await getComment(c.env.DB, h.itemId)
        if (cm) found.add(cm.articleId)
      }
    }
    ids = [...found]
  }
  const items = await listArticles(c.env.DB, { themeId, ids, limit: PAGE_SIZE + 1, offset: (page - 1) * PAGE_SIZE })
  const themes = (await listThemesWithCounts(c.env.DB))
    .filter((t) => t.articleCount > 0)
    .map((t) => ({ id: t.id, name: t.name, count: t.articleCount }))
  return c.json({ items: items.slice(0, PAGE_SIZE), hasMore: items.length > PAGE_SIZE, themes })
})

articleRoutes.get('/articles/:id', async (c) => {
  const article = await getArticle(c.env.DB, c.req.param('id'))
  if (!article || article.deletedAt) return c.json({ error: 'not_found' }, 404)
  const [comments, themes] = await Promise.all([
    listComments(c.env.DB, article.id),
    themesForItem(c.env.DB, 'article', article.id),
  ])
  return c.json({ article, comments, themes })
})

articleRoutes.post('/articles/:id/comments', async (c) => {
  const article = await getArticle(c.env.DB, c.req.param('id'))
  if (!article || article.deletedAt) return c.json({ error: 'not_found' }, 404)
  const body = await c.req.json<{ text?: string }>().catch(() => ({}) as { text?: string })
  const text = clean(body.text)
  if (!text) return c.json({ error: 'empty' }, 400)
  const comment = await addReaction(c.env, article, text)
  if ((await themesForItem(c.env.DB, 'article', article.id)).length === 0) runInBackground(c, enrichArticle(c.env, article.id))
  return c.json({ comment })
})

articleRoutes.patch('/comments/:id', async (c) => {
  const comment = await getComment(c.env.DB, c.req.param('id'))
  if (!comment) return c.json({ error: 'not_found' }, 404)
  const body = await c.req.json<{ text?: string }>().catch(() => ({}) as { text?: string })
  if (typeof body.text !== 'string') return c.json({ error: 'bad_request' }, 400)
  await updateComment(c.env.DB, comment.id, body.text)
  const article = await getArticle(c.env.DB, comment.articleId)
  await indexItem(c.env.DB, 'comment', comment.id, article?.title ?? '', body.text)
  return c.json({ ok: true })
})

articleRoutes.delete('/articles/:id', async (c) => {
  const id = c.req.param('id')
  await softDeleteArticle(c.env.DB, id)
  await removeFromIndex(c.env.DB, 'article', id)
  return c.json({ ok: true })
})

articleRoutes.delete('/comments/:id', async (c) => {
  const id = c.req.param('id')
  await softDeleteComment(c.env.DB, id)
  await removeFromIndex(c.env.DB, 'comment', id)
  return c.json({ ok: true })
})
