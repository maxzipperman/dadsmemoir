import { Hono } from 'hono'
import type { AppBindings, Env } from '../env'
import type { Conversation, Message, SeedKind } from '../../shared/types'
import { addMessage, createConversation, getConversation, latestUnfinishedConversation, setNoPushback } from '../db/conversations'
import { getArticle } from '../db/articles'
import { getProfile } from '../db/profile'
import { getPrompt } from '../db/prompts'
import { buildContext } from '../ai/context'
import { aiErrorResponse, callClaude, callClaudeJson, type ChatMessage } from '../ai/client'
import { INTERVIEWER, NO_PUSHBACK_NOTE, OPENING_QUESTION } from '../ai/instructions'

export const conversationRoutes = new Hono<AppBindings>()

type Opening = { kind: SeedKind; ref: string | null; question: string }

const USED_PROMPTS = `SELECT seed_ref FROM conversations WHERE seed_kind = 'prompt' AND seed_ref IS NOT NULL`

const snippet = (s: string, n: number) => (s.length > n ? `${s.slice(0, n).replace(/\s+\S*$/, '')}…` : s)

async function articleOpening(db: D1Database, articleId: string): Promise<Opening | null> {
  const a = await getArticle(db, articleId)
  if (!a || a.deletedAt) return null
  const c = await db
    .prepare('SELECT text FROM comments WHERE article_id = ? AND deleted_at IS NULL ORDER BY created_at DESC LIMIT 1')
    .bind(articleId)
    .first<{ text: string }>()
  const question = c
    ? `You saved "${a.title}" and wrote: "${snippet(c.text, 160)}" What in your own life makes you see it that way?`
    : `You saved "${a.title}". What made you want to keep this one?`
  return { kind: 'article', ref: a.id, question }
}

async function promptOpening(db: D1Database, excludeQuestions: string[] = []): Promise<Opening> {
  // Prefer a category he has talked about least.
  const least = await db
    .prepare(`SELECT p.category, COUNT(c.id) AS n FROM prompts p
              LEFT JOIN conversations c ON c.seed_kind = 'prompt' AND c.seed_ref = CAST(p.id AS TEXT)
              GROUP BY p.category ORDER BY n ASC, RANDOM() LIMIT 1`)
    .first<{ category: string }>()
  let p = least
    ? await db
        .prepare(`SELECT * FROM prompts WHERE category = ? AND CAST(id AS TEXT) NOT IN (${USED_PROMPTS}) ORDER BY RANDOM() LIMIT 1`)
        .bind(least.category)
        .first<Record<string, any>>()
    : null
  if (!p || excludeQuestions.includes(p.prompt_text)) {
    p = await db
      .prepare(`SELECT * FROM prompts WHERE CAST(id AS TEXT) NOT IN (${USED_PROMPTS}) ORDER BY RANDOM() LIMIT 1`)
      .first<Record<string, any>>()
  }
  if (!p) return { kind: 'open', ref: null, question: 'What would you like to tell me about today?' }
  return { kind: 'prompt', ref: String(p.id), question: p.prompt_text }
}

async function gapOpening(env: Env): Promise<Opening | null> {
  try {
    const profile = await getProfile(env.DB)
    const out = await callClaudeJson(env, {
      tier: 'small', purpose: 'opening_question', system: OPENING_QUESTION, maxTokens: 200,
      messages: [{ role: 'user', content: `What is known about him so far:\n${profile || '(nothing yet)'}` }],
    }, (x): x is { question: string } => typeof (x as any)?.question === 'string' && (x as any).question.trim().length > 0)
    return { kind: 'gap', ref: null, question: out.question.trim() }
  } catch {
    return null
  }
}

export async function chooseOpening(env: Env, exclude: string[] = []): Promise<Opening> {
  const db = env.DB
  const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString()
  const recent = await db
    .prepare(`SELECT a.id FROM comments c JOIN articles a ON a.id = c.article_id
              WHERE c.deleted_at IS NULL AND a.deleted_at IS NULL AND c.created_at > ?
              AND a.id NOT IN (SELECT seed_ref FROM conversations WHERE seed_kind = 'article' AND seed_ref IS NOT NULL)
              ORDER BY c.created_at DESC LIMIT 1`)
    .bind(weekAgo)
    .first<{ id: string }>()
  if (recent) {
    const o = await articleOpening(db, recent.id)
    if (o && !exclude.includes(o.question)) return o
  }
  if (Math.random() < 0.5) {
    const g = await gapOpening(env)
    if (g && !exclude.includes(g.question)) return g
  }
  return promptOpening(db, exclude)
}

/** Turns the stored conversation into alternating messages the API accepts. */
export function toChat(messages: Message[]): ChatMessage[] {
  const out: ChatMessage[] = [{ role: 'user', content: '(He has opened the conversation. Ask your first question.)' }]
  for (const m of messages) {
    const role = m.role === 'partner' ? 'assistant' : 'user'
    const last = out[out.length - 1]
    if (last.role === role) last.content += `\n\n${m.text}`
    else out.push({ role, content: m.text })
  }
  if (out[out.length - 1].role === 'assistant') out.push({ role: 'user', content: '(He is waiting for your next question.)' })
  return out
}

async function reply(env: Env, conv: Conversation & { messages: Message[] }): Promise<string> {
  const his = conv.messages.filter((m) => m.role === 'him').slice(-3).map((m) => m.text).join(' ')
  const context = await buildContext(env.DB, { query: his || conv.openingQuestion })
  const system = [INTERVIEWER, conv.noPushback ? NO_PUSHBACK_NOTE : '', context].filter(Boolean).join('\n\n')
  const { text } = await callClaude(env, {
    tier: 'large', purpose: 'interview', system, cacheSystem: true, maxTokens: 2048, effort: 'low',
    messages: toChat(conv.messages),
  })
  return text.trim()
}

conversationRoutes.post('/conversations', async (c) => {
  const body = await c.req.json<{ articleId?: string; promptId?: number }>().catch(() => ({}) as { articleId?: string; promptId?: number })
  let opening: Opening | null = null
  if (body.articleId) opening = await articleOpening(c.env.DB, body.articleId)
  else if (body.promptId) {
    const p = await getPrompt(c.env.DB, Number(body.promptId))
    if (p) opening = { kind: 'prompt', ref: String(p.id), question: p.promptText }
  }
  opening ??= await chooseOpening(c.env)
  const conversation = await createConversation(c.env.DB, { kind: opening.kind, ref: opening.ref, openingQuestion: opening.question })
  return c.json({ conversation, question: opening.question })
})

conversationRoutes.get('/conversations/unfinished', async (c) => {
  return c.json({ conversation: await latestUnfinishedConversation(c.env.DB) })
})

conversationRoutes.get('/conversations/:id', async (c) => {
  const conv = await getConversation(c.env.DB, c.req.param('id'))
  if (!conv) return c.json({ error: 'not_found' }, 404)
  return c.json({ conversation: conv })
})

conversationRoutes.post('/conversations/:id/answer', async (c) => {
  const id = c.req.param('id')
  const body = await c.req.json<{ text?: string }>().catch(() => ({}) as { text?: string })
  const text = (body.text ?? '').trim()
  if (!(await getConversation(c.env.DB, id))) return c.json({ error: 'not_found' }, 404)
  // His words are saved before anything else can fail.
  if (text) await addMessage(c.env.DB, id, 'him', text)
  const conv = (await getConversation(c.env.DB, id))!
  try {
    const r = await reply(c.env, conv)
    await addMessage(c.env.DB, id, 'partner', r)
    return c.json({ reply: r })
  } catch (e) {
    return aiErrorResponse(c, e)
  }
})

conversationRoutes.post('/conversations/:id/another', async (c) => {
  const conv = await getConversation(c.env.DB, c.req.param('id'))
  if (!conv) return c.json({ error: 'not_found' }, 404)
  const asked = conv.messages.filter((m) => m.role === 'partner').map((m) => m.text)
  let o = await chooseOpening(c.env, asked)
  for (let i = 0; i < 3 && asked.includes(o.question); i++) o = await promptOpening(c.env.DB, asked)
  await addMessage(c.env.DB, conv.id, 'partner', o.question)
  return c.json({ question: o.question })
})

conversationRoutes.post('/conversations/:id/no-pushback', async (c) => {
  const body = await c.req.json<{ on?: boolean }>().catch(() => ({}) as { on?: boolean })
  await setNoPushback(c.env.DB, c.req.param('id'), !!body.on)
  return c.json({ ok: true })
})
