import type { Prompt } from '../../shared/types'

const toPrompt = (r: Record<string, any>): Prompt => ({ id: r.id, category: r.category, promptText: r.prompt_text })

export async function listPrompts(db: D1Database, category?: string): Promise<Prompt[]> {
  const q = category
    ? db.prepare('SELECT * FROM prompts WHERE category = ? ORDER BY id').bind(category)
    : db.prepare('SELECT * FROM prompts ORDER BY id')
  const { results } = await q.all()
  return results.map(toPrompt)
}

export async function getPrompt(db: D1Database, id: number): Promise<Prompt | null> {
  const r = await db.prepare('SELECT * FROM prompts WHERE id = ?').bind(id).first()
  return r ? toPrompt(r) : null
}

export async function randomPrompt(db: D1Database, excludeIds: number[]): Promise<Prompt | null> {
  // One JSON parameter instead of one per id keeps us under D1's 100-variable limit.
  const r = await db
    .prepare('SELECT * FROM prompts WHERE id NOT IN (SELECT value FROM json_each(?)) ORDER BY RANDOM() LIMIT 1')
    .bind(JSON.stringify(excludeIds))
    .first()
  return r ? toPrompt(r) : null
}
