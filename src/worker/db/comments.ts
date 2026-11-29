import type { Comment } from '../../shared/types'
import { nowIso, uid } from './util'

const toComment = (r: Record<string, any>): Comment => ({
  id: r.id, articleId: r.article_id, text: r.text, createdAt: r.created_at, updatedAt: r.updated_at,
})

export async function addComment(db: D1Database, articleId: string, text: string): Promise<Comment> {
  const id = uid()
  const t = nowIso()
  await db
    .prepare('INSERT INTO comments (id, article_id, text, created_at, updated_at) VALUES (?,?,?,?,?)')
    .bind(id, articleId, text, t, t)
    .run()
  await db.prepare('UPDATE articles SET updated_at = ? WHERE id = ?').bind(t, articleId).run()
  return { id, articleId, text, createdAt: t, updatedAt: t }
}

export async function getComment(db: D1Database, id: string): Promise<Comment | null> {
  const r = await db.prepare('SELECT * FROM comments WHERE id = ?').bind(id).first()
  return r ? toComment(r) : null
}

export async function updateComment(db: D1Database, id: string, text: string): Promise<void> {
  await db.prepare('UPDATE comments SET text = ?, updated_at = ? WHERE id = ?').bind(text, nowIso(), id).run()
}

export async function listComments(db: D1Database, articleId: string): Promise<Comment[]> {
  const { results } = await db
    .prepare('SELECT * FROM comments WHERE article_id = ? AND deleted_at IS NULL ORDER BY created_at, rowid')
    .bind(articleId)
    .all()
  return results.map(toComment)
}

export async function softDeleteComment(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE comments SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run()
}

export async function restoreComment(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE comments SET deleted_at = NULL WHERE id = ?').bind(id).run()
}
