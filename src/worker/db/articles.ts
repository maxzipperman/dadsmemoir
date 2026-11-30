import type { Article, ArticleListItem, NewArticle } from '../../shared/types'
import { nowIso, uid } from './util'

type Row = Record<string, any>

export const toArticle = (r: Row): Article => ({
  id: r.id, url: r.url, urlKey: r.url_key, title: r.title, siteName: r.site_name,
  sharedBy: r.shared_by, postText: r.post_text, storyUrl: r.story_url, bodyText: r.body_text,
  summary: r.summary, createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at,
})

export async function createArticle(db: D1Database, a: NewArticle): Promise<Article> {
  const id = uid()
  const t = nowIso()
  await db
    .prepare(`INSERT INTO articles (id, url, url_key, title, site_name, shared_by, post_text, story_url, body_text, created_at, updated_at)
              VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .bind(id, a.url, a.urlKey, a.title, a.siteName, a.sharedBy, a.postText, a.storyUrl, a.bodyText, t, t)
    .run()
  return (await getArticle(db, id))!
}

export async function getArticle(db: D1Database, id: string): Promise<Article | null> {
  const r = await db.prepare('SELECT * FROM articles WHERE id = ?').bind(id).first()
  return r ? toArticle(r) : null
}

export async function findArticleByUrlKey(db: D1Database, key: string): Promise<Article | null> {
  const r = await db.prepare('SELECT * FROM articles WHERE url_key = ?').bind(key).first()
  return r ? toArticle(r) : null
}

export async function listArticles(
  db: D1Database,
  opts: { themeId?: string; ftsQuery?: string; limit: number; offset: number },
): Promise<ArticleListItem[]> {
  const where = ['a.deleted_at IS NULL']
  const binds: unknown[] = []
  if (opts.themeId) {
    where.push(`a.id IN (SELECT item_id FROM item_themes WHERE item_kind = 'article' AND theme_id = ?)`)
    binds.push(opts.themeId)
  }
  if (opts.ftsQuery) {
    where.push(`a.id IN (
      SELECT item_id FROM search_index WHERE search_index MATCH ? AND kind = 'article'
      UNION SELECT cm.article_id FROM search_index s JOIN comments cm ON cm.id = s.item_id
        WHERE search_index MATCH ? AND s.kind = 'comment' AND cm.deleted_at IS NULL)`)
    binds.push(opts.ftsQuery, opts.ftsQuery)
  }
  const { results } = await db
    .prepare(`SELECT a.id, a.title, a.site_name, a.created_at, a.summary,
                (SELECT text FROM comments c WHERE c.article_id = a.id AND c.deleted_at IS NULL ORDER BY c.created_at LIMIT 1) AS first_reaction
              FROM articles a WHERE ${where.join(' AND ')}
              ORDER BY a.created_at DESC, a.rowid DESC LIMIT ? OFFSET ?`)
    .bind(...binds, opts.limit, opts.offset)
    .all()
  return results.map((r: Row) => ({
    id: r.id, title: r.title, siteName: r.site_name, createdAt: r.created_at, summary: r.summary, firstReaction: r.first_reaction,
  }))
}

export async function setArticleSummary(db: D1Database, id: string, summary: string): Promise<void> {
  await db.prepare('UPDATE articles SET summary = ?, updated_at = ? WHERE id = ?').bind(summary, nowIso(), id).run()
}

export async function touchArticle(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE articles SET updated_at = ? WHERE id = ?').bind(nowIso(), id).run()
}

export async function softDeleteArticle(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE articles SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run()
}

export async function restoreArticle(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE articles SET deleted_at = NULL WHERE id = ?').bind(id).run()
}
