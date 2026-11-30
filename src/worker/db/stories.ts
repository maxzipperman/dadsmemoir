import type { Story } from '../../shared/types'
import { nowIso, uid } from './util'

const toStory = (r: Record<string, any>): Story => ({
  id: r.id, title: r.title, text: r.text, conversationId: r.conversation_id, status: r.status,
  needsReview: !!r.needs_review, createdAt: r.created_at, updatedAt: r.updated_at,
})

export async function createStory(
  db: D1Database,
  s: { title: string; text: string; conversationId: string | null; needsReview: boolean },
): Promise<Story> {
  const id = uid()
  const t = nowIso()
  await db
    .prepare('INSERT INTO stories (id, title, text, conversation_id, needs_review, created_at, updated_at) VALUES (?,?,?,?,?,?,?)')
    .bind(id, s.title, s.text, s.conversationId, s.needsReview ? 1 : 0, t, t)
    .run()
  return (await getStory(db, id))!
}

export async function getStory(db: D1Database, id: string): Promise<Story | null> {
  const r = await db.prepare('SELECT * FROM stories WHERE id = ?').bind(id).first()
  return r ? toStory(r) : null
}

export async function updateStory(db: D1Database, id: string, patch: { title?: string; text?: string; status?: 'draft' | 'final' }): Promise<Story | null> {
  const cur = await getStory(db, id)
  if (!cur) return null
  await db
    .prepare('UPDATE stories SET title = ?, text = ?, status = ?, updated_at = ? WHERE id = ?')
    .bind(patch.title ?? cur.title, patch.text ?? cur.text, patch.status ?? cur.status, nowIso(), id)
    .run()
  return getStory(db, id)
}

export async function listStories(db: D1Database, opts: { status?: 'draft' | 'final' } = {}): Promise<Story[]> {
  const q = opts.status
    ? db.prepare('SELECT * FROM stories WHERE deleted_at IS NULL AND status = ? ORDER BY updated_at DESC').bind(opts.status)
    : db.prepare('SELECT * FROM stories WHERE deleted_at IS NULL ORDER BY updated_at DESC')
  const { results } = await q.all()
  return results.map(toStory)
}

export async function softDeleteStory(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE stories SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run()
}

export async function restoreStory(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE stories SET deleted_at = NULL WHERE id = ?').bind(id).run()
}
