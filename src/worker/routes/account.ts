import { Hono } from 'hono'
import type { AppBindings } from '../env'
import type { RecentItem } from '../../shared/types'
import { getArticle, restoreArticle } from '../db/articles'
import { getComment, restoreComment } from '../db/comments'
import { getStory, restoreStory } from '../db/stories'
import { restoreChapter } from '../db/chapters'
import { listRecentlyRemoved } from '../db/removed'
import { indexItem } from '../db/search'
import { indexArticle } from './articles'
import { latestUnfinishedConversation } from '../db/conversations'
import { monthSpend } from '../db/usage'
import { budgetUsd, monthKey } from '../ai/client'

export const accountRoutes = new Hono<AppBindings>()

export function whenText(iso: string, now = new Date()): string {
  const days = Math.floor((Date.parse(now.toISOString().slice(0, 10)) - Date.parse(iso.slice(0, 10))) / 86400000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return `on ${new Date(iso).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`
}

accountRoutes.get('/recent', async (c) => {
  const db = c.env.DB
  const { results } = await db
    .prepare(`SELECT * FROM (
        SELECT 'article' AS kind, a.id, a.title, a.updated_at,
          (SELECT MAX(created_at) FROM comments cm WHERE cm.article_id = a.id AND cm.deleted_at IS NULL) AS last_comment, NULL AS status
        FROM articles a WHERE a.deleted_at IS NULL
        UNION ALL SELECT 'story', id, title, updated_at, NULL, status FROM stories WHERE deleted_at IS NULL
        UNION ALL SELECT 'chapter', id, title, updated_at, NULL, NULL FROM chapters WHERE deleted_at IS NULL
      ) ORDER BY updated_at DESC LIMIT 3`)
    .all<Record<string, any>>()
  const items: RecentItem[] = results.map((r) => {
    let note: string
    if (r.kind === 'article') note = r.last_comment ? `you added a thought ${whenText(r.last_comment)}` : `saved ${whenText(r.updated_at)}`
    else if (r.kind === 'story') note = r.status === 'draft' ? 'story draft' : `story, changed ${whenText(r.updated_at)}`
    else note = `chapter, changed ${whenText(r.updated_at)}`
    return { kind: r.kind, id: r.id, title: r.title || 'Untitled', note }
  })
  const open = await latestUnfinishedConversation(db)
  if (open) {
    const firstQ = open.messages.find((m) => m.role === 'partner')?.text ?? 'Your conversation'
    items.unshift({ kind: 'conversation', id: open.id, title: firstQ.length > 70 ? `${firstQ.slice(0, 70)}…` : firstQ, note: 'a conversation you can finish' })
  }
  return c.json({ items: items.slice(0, 3) })
})

accountRoutes.get('/removed', async (c) => c.json({ items: await listRecentlyRemoved(c.env.DB) }))

accountRoutes.post('/restore', async (c) => {
  const body = await c.req.json<{ kind?: string; id?: string }>().catch(() => ({}) as { kind?: string; id?: string })
  const { kind, id } = body
  if (!id) return c.json({ error: 'bad_request' }, 400)
  const db = c.env.DB
  switch (kind) {
    case 'article': {
      await restoreArticle(db, id)
      const a = await getArticle(db, id)
      if (a) await indexArticle(c.env, a)
      break
    }
    case 'comment': {
      await restoreComment(db, id)
      const cm = await getComment(db, id)
      if (cm) await indexItem(db, 'comment', cm.id, (await getArticle(db, cm.articleId))?.title ?? '', cm.text)
      break
    }
    case 'story': {
      await restoreStory(db, id)
      const s = await getStory(db, id)
      if (s) await indexItem(db, 'story', s.id, s.title, s.text)
      break
    }
    case 'chapter':
      await restoreChapter(db, id)
      break
    default:
      return c.json({ error: 'bad_request' }, 400)
  }
  return c.json({ ok: true })
})

const EXPORT_TABLES = [
  'articles', 'comments', 'conversations', 'messages', 'stories', 'themes', 'item_themes',
  'syntheses', 'chapters', 'chapter_items', 'chapter_versions', 'profile',
] as const

accountRoutes.get('/export', async (c) => {
  const out: Record<string, unknown> = { exportedAt: new Date().toISOString() }
  for (const t of EXPORT_TABLES) out[t] = (await c.env.DB.prepare(`SELECT * FROM ${t}`).all()).results
  return c.json(out)
})

accountRoutes.get('/usage', async (c) => {
  const spent = await monthSpend(c.env.DB, monthKey(new Date()))
  return c.json({ spentUsd: Math.round(spent * 100) / 100, budgetUsd: budgetUsd(c.env) })
})
