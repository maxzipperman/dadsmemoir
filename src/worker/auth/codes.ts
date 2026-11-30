import { sha256Hex } from './crypto'

export const CODE_TTL_MS = 15 * 60 * 1000
export const MAX_ATTEMPTS = 5
export const MAX_SENDS_PER_HOUR = 10
export const MAX_SENDS_PER_IP_PER_HOUR = 3

export class RateLimitedError extends Error {}

function generateCode(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000
  return n.toString().padStart(6, '0')
}

/** Creates a new code, invalidating older ones. Throws RateLimitedError after 5 sends in an hour. */
export async function issueCode(db: D1Database, now: Date = new Date(), ip: string | null = null): Promise<string> {
  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString()
  const recent = await db
    .prepare('SELECT COUNT(*) AS n, SUM(CASE WHEN ip = ? THEN 1 ELSE 0 END) AS mine FROM login_codes WHERE created_at > ?')
    .bind(ip, hourAgo)
    .first<{ n: number; mine: number | null }>()
  if ((recent?.n ?? 0) >= MAX_SENDS_PER_HOUR) throw new RateLimitedError('too many codes')
  if (ip && (recent?.mine ?? 0) >= MAX_SENDS_PER_IP_PER_HOUR) throw new RateLimitedError('too many codes from this address')
  const code = generateCode()
  const nowIso = now.toISOString()
  await db.batch([
    db.prepare('UPDATE login_codes SET expires_at = ? WHERE expires_at > ?').bind(nowIso, nowIso),
    db.prepare('INSERT INTO login_codes (code_hash, expires_at, created_at, ip) VALUES (?,?,?,?)')
      .bind(await sha256Hex(code), new Date(now.getTime() + CODE_TTL_MS).toISOString(), nowIso, ip),
  ])
  return code
}

export async function verifyCode(db: D1Database, code: string, now: Date = new Date()): Promise<boolean> {
  const nowIso = now.toISOString()
  const row = await db
    .prepare('SELECT rowid, code_hash, attempts FROM login_codes WHERE expires_at > ? ORDER BY created_at DESC LIMIT 1')
    .bind(nowIso)
    .first<{ rowid: number; code_hash: string; attempts: number }>()
  if (!row || row.attempts >= MAX_ATTEMPTS) return false
  const clean = code.replace(/\D/g, '')
  if ((await sha256Hex(clean)) !== row.code_hash) {
    await db.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE rowid = ?').bind(row.rowid).run()
    return false
  }
  await db.prepare('UPDATE login_codes SET expires_at = ? WHERE rowid = ?').bind(nowIso, row.rowid).run()
  return true
}
