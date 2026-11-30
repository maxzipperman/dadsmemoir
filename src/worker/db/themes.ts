import type { Theme, ThemeWithCounts } from '../../shared/types'
import { nowIso, uid } from './util'

export async function upsertThemeByName(db: D1Database, name: string): Promise<Theme> {
  const clean = name.trim().slice(0, 80)
  const existing = await db.prepare('SELECT id, name, merged_into FROM themes WHERE name = ?').bind(clean).first<Record<string, any>>()
  if (existing) {
    if (existing.merged_into) {
      const into = await db.prepare('SELECT id, name FROM themes WHERE id = ?').bind(existing.merged_into).first<Theme>()
      if (into) return into
    }
    return { id: existing.id, name: existing.name }
  }
  const id = uid()
  await db.prepare('INSERT INTO themes (id, name, created_at) VALUES (?,?,?)').bind(id, clean, nowIso()).run()
  return { id, name: clean }
}

export async function linkItemToTheme(db: D1Database, themeId: string, kind: 'article' | 'story', itemId: string): Promise<void> {
  await db.prepare('INSERT OR IGNORE INTO item_themes (theme_id, item_kind, item_id) VALUES (?,?,?)').bind(themeId, kind, itemId).run()
}

export async function getTheme(db: D1Database, id: string): Promise<Theme | null> {
  return db.prepare('SELECT id, name FROM themes WHERE id = ? AND merged_into IS NULL').bind(id).first<Theme>()
}

export async function listThemeNames(db: D1Database): Promise<string[]> {
  const { results } = await db.prepare('SELECT name FROM themes WHERE merged_into IS NULL ORDER BY name').all<{ name: string }>()
  return results.map((r) => r.name)
}

export async function themesForItem(db: D1Database, kind: 'article' | 'story', itemId: string): Promise<Theme[]> {
  const { results } = await db
    .prepare('SELECT t.id, t.name FROM themes t JOIN item_themes it ON it.theme_id = t.id WHERE it.item_kind = ? AND it.item_id = ? AND t.merged_into IS NULL')
    .bind(kind, itemId)
    .all<Theme>()
  return results
}

export async function listThemesWithCounts(db: D1Database): Promise<ThemeWithCounts[]> {
  const { results } = await db
    .prepare(`SELECT t.id, t.name,
        (SELECT COUNT(*) FROM item_themes it JOIN articles a ON a.id = it.item_id WHERE it.theme_id = t.id AND it.item_kind = 'article' AND a.deleted_at IS NULL) AS article_count,
        (SELECT COUNT(*) FROM item_themes it JOIN stories s ON s.id = it.item_id WHERE it.theme_id = t.id AND it.item_kind = 'story' AND s.deleted_at IS NULL) AS story_count,
        EXISTS (SELECT 1 FROM syntheses y WHERE y.theme_id = t.id) AS has_synthesis
      FROM themes t WHERE t.merged_into IS NULL ORDER BY t.name`)
    .all<Record<string, any>>()
  return results
    .map((r) => ({ id: r.id, name: r.name, articleCount: r.article_count, storyCount: r.story_count, hasSynthesis: !!r.has_synthesis }))
    .filter((t) => t.articleCount + t.storyCount > 0)
}

export async function renameTheme(db: D1Database, id: string, name: string): Promise<void> {
  await db.prepare('UPDATE themes SET name = ? WHERE id = ?').bind(name.trim().slice(0, 80), id).run()
}

export async function mergeThemes(db: D1Database, fromId: string, intoId: string): Promise<void> {
  if (fromId === intoId) return
  await db.batch([
    db.prepare('INSERT OR IGNORE INTO item_themes (theme_id, item_kind, item_id) SELECT ?, item_kind, item_id FROM item_themes WHERE theme_id = ?').bind(intoId, fromId),
    db.prepare('DELETE FROM item_themes WHERE theme_id = ?').bind(fromId),
    db.prepare('UPDATE themes SET merged_into = ? WHERE id = ?').bind(intoId, fromId),
  ])
}

export async function itemsForTheme(db: D1Database, themeId: string): Promise<{ kind: 'article' | 'story'; id: string }[]> {
  const { results } = await db
    .prepare(`SELECT it.item_kind AS kind, it.item_id AS id FROM item_themes it
      LEFT JOIN articles a ON it.item_kind = 'article' AND a.id = it.item_id
      LEFT JOIN stories s ON it.item_kind = 'story' AND s.id = it.item_id
      WHERE it.theme_id = ? AND COALESCE(a.deleted_at, s.deleted_at) IS NULL
        AND (a.id IS NOT NULL OR s.id IS NOT NULL)`)
    .bind(themeId)
    .all<{ kind: 'article' | 'story'; id: string }>()
  return results
}
