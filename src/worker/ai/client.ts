import Anthropic from '@anthropic-ai/sdk'
import type { Context } from 'hono'
import type { Env } from '../env'
import { monthSpend, recordUsage } from '../db/usage'

export type Tier = 'large' | 'small'
export type ChatMessage = { role: 'user' | 'assistant'; content: string }
export type Effort = 'low' | 'medium' | 'high'

/** Current models think before answering, and thinking counts toward max_tokens, so never go below this. */
export const MIN_MAX_TOKENS = 2048

export type Transport = (params: {
  apiKey: string
  model: string
  system: string
  messages: ChatMessage[]
  max_tokens: number
  effort: Effort
  cacheSystem: boolean
}) => Promise<{ text: string; inputTokens: number; outputTokens: number }>

export class BudgetExhaustedError extends Error {}
export class AiUnavailableError extends Error {}

export interface ClaudeRequest {
  tier: Tier
  purpose: string
  system: string
  messages: ChatMessage[]
  maxTokens: number
  /** How hard the model thinks. Defaults to 'low' on the small tier and 'medium' on the large tier. */
  effort?: Effort
  cacheSystem?: boolean
}

export interface ClaudeDeps {
  transport?: Transport
  now?: () => Date
}

/** Test hook: lets integration tests swap the transport used by routes. */
export const aiDefaults: ClaudeDeps = {}

export const anthropicTransport: Transport = async (p) => {
  const client = new Anthropic({ apiKey: p.apiKey })
  const res = await client.messages.create({
    model: p.model,
    max_tokens: p.max_tokens,
    system: p.cacheSystem ? [{ type: 'text', text: p.system, cache_control: { type: 'ephemeral' } }] : p.system,
    messages: p.messages,
    output_config: { effort: p.effort },
  })
  const text = res.content.map((b) => (b.type === 'text' ? b.text : '')).join('')
  const u = res.usage
  // Cache writes cost more than plain input and cache reads less; counting both generously keeps the meter on the safe side.
  const inputTokens = u.input_tokens + Math.ceil((u.cache_creation_input_tokens ?? 0) * 1.25) + (u.cache_read_input_tokens ?? 0)
  return { text, inputTokens, outputTokens: u.output_tokens }
}

export const monthKey = (d: Date) => d.toISOString().slice(0, 7)

const num = (v: string | undefined, fallback: number) => {
  const n = Number(v)
  return v !== undefined && v !== '' && Number.isFinite(n) ? n : fallback
}

export function budgetUsd(env: Env): number {
  return num(env.MONTHLY_BUDGET_USD, 20)
}

const price = (v: string | undefined): number | null => {
  const n = Number(v)
  return v !== undefined && v.trim() !== '' && Number.isFinite(n) && n > 0 ? n : null
}

function prices(env: Env, tier: Tier): { input: number; output: number } | null {
  const input = price(tier === 'large' ? env.PRICE_LARGE_IN : env.PRICE_SMALL_IN)
  const output = price(tier === 'large' ? env.PRICE_LARGE_OUT : env.PRICE_SMALL_OUT)
  return input !== null && output !== null ? { input, output } : null
}

export async function callClaude(env: Env, req: ClaudeRequest, deps: ClaudeDeps = {}): Promise<{ text: string; costUsd: number }> {
  const now = (deps.now ?? aiDefaults.now ?? (() => new Date()))()
  const month = monthKey(now)
  const p = prices(env, req.tier)
  if (!p) {
    // Without prices the meter can't count, so the budget can't be enforced. Rest rather than spend blindly.
    console.error(`PRICE_${req.tier.toUpperCase()}_IN / _OUT are missing or not numbers; the writing helper is switched off until they are set.`)
    throw new BudgetExhaustedError('prices not configured')
  }
  if ((await monthSpend(env.DB, month)) >= budgetUsd(env)) throw new BudgetExhaustedError('monthly budget reached')
  const transport = deps.transport ?? aiDefaults.transport ?? anthropicTransport
  let out: Awaited<ReturnType<Transport>>
  try {
    out = await transport({
      apiKey: env.ANTHROPIC_API_KEY,
      model: req.tier === 'large' ? env.MODEL_LARGE : env.MODEL_SMALL,
      system: req.system,
      messages: req.messages,
      max_tokens: Math.max(req.maxTokens, MIN_MAX_TOKENS),
      effort: req.effort ?? (req.tier === 'small' ? 'low' : 'medium'),
      cacheSystem: req.cacheSystem ?? false,
    })
  } catch (e) {
    console.error('claude call failed', req.purpose, e)
    throw new AiUnavailableError(e instanceof Error ? e.message : 'unavailable')
  }
  const costUsd = (out.inputTokens / 1e6) * p.input + (out.outputTokens / 1e6) * p.output
  await recordUsage(env.DB, {
    month, tier: req.tier, purpose: req.purpose, inputTokens: out.inputTokens, outputTokens: out.outputTokens, costUsd,
  })
  // An empty reply means the model declined or ran out of room; never hand an empty answer to the page.
  if (!out.text.trim()) throw new AiUnavailableError('empty reply')
  return { text: out.text, costUsd }
}

/** Pulls the first balanced {...} object out of a reply. */
export function extractJsonObject(text: string): unknown {
  const start = text.indexOf('{')
  if (start < 0) return undefined
  let depth = 0
  let inStr = false
  let esc = false
  for (let i = start; i < text.length; i++) {
    const ch = text[i]
    if (inStr) {
      if (esc) esc = false
      else if (ch === '\\') esc = true
      else if (ch === '"') inStr = false
      continue
    }
    if (ch === '"') inStr = true
    else if (ch === '{') depth++
    else if (ch === '}' && --depth === 0) {
      try { return JSON.parse(text.slice(start, i + 1)) } catch { return undefined }
    }
  }
  return undefined
}

export async function callClaudeJson<T>(
  env: Env,
  req: ClaudeRequest,
  validate: (x: unknown) => x is T,
  deps: ClaudeDeps = {},
): Promise<T> {
  const first = await callClaude(env, req, deps)
  const parsed = extractJsonObject(first.text)
  if (validate(parsed)) return parsed
  const retry = await callClaude(env, {
    ...req,
    messages: [
      ...req.messages,
      { role: 'assistant', content: first.text || '(no reply)' },
      { role: 'user', content: 'Please reply with only the JSON object, exactly in the format asked.' },
    ],
  }, deps)
  const again = extractJsonObject(retry.text)
  if (validate(again)) return again
  throw new AiUnavailableError('could not read the helper reply')
}

export function aiErrorResponse(c: Context, err: unknown) {
  if (err instanceof BudgetExhaustedError) return c.json({ error: 'ai_resting' }, 503)
  if (err instanceof AiUnavailableError) return c.json({ error: 'ai_unavailable' }, 502)
  throw err
}
