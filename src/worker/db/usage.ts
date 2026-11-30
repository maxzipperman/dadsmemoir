import { nowIso, uid } from './util'

export interface UsageRow {
  month: string
  tier: 'large' | 'small'
  purpose: string
  inputTokens: number
  outputTokens: number
  costUsd: number
}

export async function recordUsage(db: D1Database, row: UsageRow): Promise<void> {
  await db
    .prepare('INSERT INTO ai_usage (id, month, tier, purpose, input_tokens, output_tokens, cost_usd, created_at) VALUES (?,?,?,?,?,?,?,?)')
    .bind(uid(), row.month, row.tier, row.purpose, row.inputTokens, row.outputTokens, row.costUsd, nowIso())
    .run()
}

export async function monthSpend(db: D1Database, month: string): Promise<number> {
  const r = await db.prepare('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM ai_usage WHERE month = ?').bind(month).first<{ total: number }>()
  return r?.total ?? 0
}
