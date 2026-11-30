import type { Synthesis, SynthesisBody } from '../../shared/types'
import { nowIso, uid } from './util'

const toSynthesis = (r: Record<string, any>): Synthesis => ({
  id: r.id, themeId: r.theme_id, version: r.version, body: JSON.parse(r.body_json), createdAt: r.created_at,
})

export async function saveSynthesis(db: D1Database, themeId: string, body: SynthesisBody): Promise<Synthesis> {
  const id = uid()
  await db
    .prepare(`INSERT INTO syntheses (id, theme_id, version, body_json, created_at)
              VALUES (?, ?, (SELECT COALESCE(MAX(version),0)+1 FROM syntheses WHERE theme_id = ?), ?, ?)`)
    .bind(id, themeId, themeId, JSON.stringify(body), nowIso())
    .run()
  return toSynthesis((await db.prepare('SELECT * FROM syntheses WHERE id = ?').bind(id).first())!)
}

export async function latestSynthesis(db: D1Database, themeId: string): Promise<Synthesis | null> {
  const r = await db.prepare('SELECT * FROM syntheses WHERE theme_id = ? ORDER BY version DESC LIMIT 1').bind(themeId).first()
  return r ? toSynthesis(r) : null
}

export async function getSynthesisVersion(db: D1Database, themeId: string, version: number): Promise<Synthesis | null> {
  const r = await db.prepare('SELECT * FROM syntheses WHERE theme_id = ? AND version = ?').bind(themeId, version).first()
  return r ? toSynthesis(r) : null
}

export async function getSynthesis(db: D1Database, id: string): Promise<Synthesis | null> {
  const r = await db.prepare('SELECT * FROM syntheses WHERE id = ?').bind(id).first()
  return r ? toSynthesis(r) : null
}

export async function listSynthesisVersions(db: D1Database, themeId: string): Promise<{ version: number; createdAt: string }[]> {
  const { results } = await db
    .prepare('SELECT version, created_at FROM syntheses WHERE theme_id = ? ORDER BY version DESC')
    .bind(themeId)
    .all<Record<string, any>>()
  return results.map((r) => ({ version: r.version, createdAt: r.created_at }))
}
