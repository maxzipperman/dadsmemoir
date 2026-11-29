import { getProfile } from '../db/profile'
import { searchItems } from '../db/search'

/** What the AI is told about him: his profile plus a few of his own related items. */
export async function buildContext(db: D1Database, opts: { query: string; maxChars?: number }): Promise<string> {
  const max = opts.maxChars ?? 8000
  const profile = (await getProfile(db)).trim()
  const hits = opts.query.trim() ? await searchItems(db, opts.query, 8) : []
  let out = `What you know about him:\n${profile ? profile.slice(0, Math.floor(max / 2)) : '(nothing yet)'}`
  if (hits.length) {
    out += '\n\nThings he has saved or written that may be related:'
    for (const h of hits) {
      const line = `\n[${h.kind} ${h.itemId}] ${h.title}: ${h.snippet}`
      if (out.length + line.length > max) break
      out += line
    }
  }
  return out.slice(0, max)
}
