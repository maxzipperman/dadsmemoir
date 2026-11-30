import { randomToken, sha256Hex } from './crypto'

export const SESSION_TTL_S = 31536000
const DAY_MS = 24 * 60 * 60 * 1000

export async function createSession(db: D1Database, now: Date = new Date()): Promise<string> {
  const token = randomToken()
  const t = now.toISOString()
  await db
    .prepare('INSERT INTO sessions (token_hash, created_at, expires_at, renewed_at) VALUES (?,?,?,?)')
    .bind(await sha256Hex(token), t, new Date(now.getTime() + SESSION_TTL_S * 1000).toISOString(), t)
    .run()
  return token
}

/** Returns true for a live session, extending it to a full year at most once a day. */
export async function validateSession(db: D1Database, token: string, now: Date = new Date()): Promise<boolean> {
  const hash = await sha256Hex(token)
  const row = await db
    .prepare('SELECT expires_at, renewed_at FROM sessions WHERE token_hash = ?')
    .bind(hash)
    .first<{ expires_at: string; renewed_at: string }>()
  if (!row || row.expires_at <= now.toISOString()) return false
  if (now.getTime() - Date.parse(row.renewed_at) > DAY_MS) {
    await db
      .prepare('UPDATE sessions SET expires_at = ?, renewed_at = ? WHERE token_hash = ?')
      .bind(new Date(now.getTime() + SESSION_TTL_S * 1000).toISOString(), now.toISOString(), hash)
      .run()
  }
  return true
}

export async function deleteSession(db: D1Database, token: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run()
}
