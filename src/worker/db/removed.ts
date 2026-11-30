import type { RemovedItem } from '../../shared/types'

export async function listRecentlyRemoved(db: D1Database): Promise<RemovedItem[]> {
  const { results } = await db
    .prepare(`SELECT 'article' AS kind, id, title, deleted_at FROM articles WHERE deleted_at IS NOT NULL
      UNION ALL SELECT 'comment', id, substr(text, 1, 80), deleted_at FROM comments WHERE deleted_at IS NOT NULL
      UNION ALL SELECT 'story', id, title, deleted_at FROM stories WHERE deleted_at IS NOT NULL
      UNION ALL SELECT 'chapter', id, title, deleted_at FROM chapters WHERE deleted_at IS NOT NULL
      ORDER BY deleted_at DESC LIMIT 100`)
    .all<Record<string, any>>()
  return results.map((r) => ({ kind: r.kind, id: r.id, title: r.title || 'Untitled', deletedAt: r.deleted_at }))
}
