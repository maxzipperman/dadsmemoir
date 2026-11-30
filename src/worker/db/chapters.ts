import type { Chapter, ChapterItem } from '../../shared/types'
import { nowIso, uid } from './util'

const toChapter = (r: Record<string, any>): Chapter => ({
  id: r.id, title: r.title, position: r.position, draftText: r.draft_text, createdAt: r.created_at, updatedAt: r.updated_at,
})

export async function createChapter(db: D1Database, title: string): Promise<Chapter> {
  const id = uid()
  const t = nowIso()
  await db
    .prepare(`INSERT INTO chapters (id, title, position, created_at, updated_at)
              VALUES (?, ?, (SELECT COALESCE(MAX(position),0)+1 FROM chapters), ?, ?)`)
    .bind(id, title, t, t)
    .run()
  return (await getChapter(db, id))!
}

export async function getChapter(db: D1Database, id: string): Promise<Chapter | null> {
  const r = await db.prepare('SELECT * FROM chapters WHERE id = ?').bind(id).first()
  return r ? toChapter(r) : null
}

export async function listChapters(db: D1Database): Promise<Chapter[]> {
  const { results } = await db.prepare('SELECT * FROM chapters WHERE deleted_at IS NULL ORDER BY position').all()
  return results.map(toChapter)
}

export async function updateChapter(db: D1Database, id: string, patch: { title?: string; draftText?: string }): Promise<void> {
  const cur = await getChapter(db, id)
  if (!cur) return
  await db
    .prepare('UPDATE chapters SET title = ?, draft_text = ?, updated_at = ? WHERE id = ?')
    .bind(patch.title ?? cur.title, patch.draftText ?? cur.draftText, nowIso(), id)
    .run()
}

export async function updateChapterDraft(db: D1Database, id: string, text: string): Promise<void> {
  await updateChapter(db, id, { draftText: text })
}

export async function setChapterItems(db: D1Database, id: string, items: ChapterItem[]): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM chapter_items WHERE chapter_id = ?').bind(id),
    ...items.map((it, i) =>
      db.prepare('INSERT INTO chapter_items (chapter_id, position, item_kind, item_id) VALUES (?,?,?,?)').bind(id, i, it.kind, it.id),
    ),
  ])
}

export async function getChapterItems(db: D1Database, id: string): Promise<ChapterItem[]> {
  const { results } = await db
    .prepare('SELECT item_kind AS kind, item_id AS id FROM chapter_items WHERE chapter_id = ? ORDER BY position')
    .bind(id)
    .all<ChapterItem>()
  return results
}

export async function saveChapterVersion(db: D1Database, id: string, text: string): Promise<void> {
  await db.prepare('INSERT INTO chapter_versions (id, chapter_id, text, created_at) VALUES (?,?,?,?)').bind(uid(), id, text, nowIso()).run()
}

export async function listChapterVersions(db: D1Database, id: string): Promise<{ id: string; text: string; createdAt: string }[]> {
  const { results } = await db
    .prepare('SELECT id, text, created_at FROM chapter_versions WHERE chapter_id = ? ORDER BY created_at DESC, rowid DESC')
    .bind(id)
    .all<Record<string, any>>()
  return results.map((r) => ({ id: r.id, text: r.text, createdAt: r.created_at }))
}

export async function setChapterOrder(db: D1Database, ids: string[]): Promise<void> {
  if (ids.length === 0) return
  await db.batch(ids.map((cid, i) => db.prepare('UPDATE chapters SET position = ? WHERE id = ?').bind(i + 1, cid)))
}

export async function softDeleteChapter(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE chapters SET deleted_at = ? WHERE id = ?').bind(nowIso(), id).run()
}

export async function restoreChapter(db: D1Database, id: string): Promise<void> {
  await db.prepare('UPDATE chapters SET deleted_at = NULL WHERE id = ?').bind(id).run()
}
