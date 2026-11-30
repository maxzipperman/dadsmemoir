import { nowIso } from './util'

export async function getProfile(db: D1Database): Promise<string> {
  const r = await db.prepare('SELECT text FROM profile WHERE id = 1').first<{ text: string }>()
  return r?.text ?? ''
}

export async function setProfile(db: D1Database, text: string): Promise<void> {
  await db
    .prepare('INSERT INTO profile (id, text, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET text = excluded.text, updated_at = excluded.updated_at')
    .bind(text, nowIso())
    .run()
}
