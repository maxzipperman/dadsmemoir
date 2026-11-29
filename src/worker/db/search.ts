export type SearchKind = 'article' | 'comment' | 'story'

export interface SearchHit {
  kind: SearchKind
  itemId: string
  title: string
  snippet: string
}

export function toFtsQuery(query: string): string | null {
  const words = query.match(/[\p{L}\p{N}']+/gu) ?? []
  const cleaned = words.map((w) => w.replace(/'/g, '')).filter((w) => w.length > 0).slice(0, 20)
  if (cleaned.length === 0) return null
  return cleaned.map((w) => `"${w}"`).join(' OR ')
}

export async function indexItem(db: D1Database, kind: SearchKind, itemId: string, title: string, body: string): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM search_index WHERE kind = ? AND item_id = ?').bind(kind, itemId),
    db.prepare('INSERT INTO search_index (kind, item_id, title, body) VALUES (?,?,?,?)').bind(kind, itemId, title, body),
  ])
}

export async function removeFromIndex(db: D1Database, kind: SearchKind, itemId: string): Promise<void> {
  await db.prepare('DELETE FROM search_index WHERE kind = ? AND item_id = ?').bind(kind, itemId).run()
}

export async function searchItems(db: D1Database, query: string, limit: number): Promise<SearchHit[]> {
  const fts = toFtsQuery(query)
  if (!fts) return []
  const { results } = await db
    .prepare(`SELECT kind, item_id, title, snippet(search_index, 3, '', '', '…', 40) AS snippet
              FROM search_index WHERE search_index MATCH ? ORDER BY bm25(search_index) LIMIT ?`)
    .bind(fts, limit)
    .all<Record<string, any>>()
  return results.map((r) => ({ kind: r.kind, itemId: r.item_id, title: r.title, snippet: r.snippet }))
}
