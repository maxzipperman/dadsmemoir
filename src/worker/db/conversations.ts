import type { Conversation, Message, SeedKind } from '../../shared/types'
import { nowIso, uid } from './util'

type Row = Record<string, any>

const toConversation = (r: Row): Conversation => ({
  id: r.id, seedKind: r.seed_kind, seedRef: r.seed_ref, openingQuestion: r.opening_question,
  noPushback: !!r.no_pushback, createdAt: r.created_at, endedAt: r.ended_at, storyId: r.story_id,
})

const toMessage = (r: Row): Message => ({
  id: r.id, conversationId: r.conversation_id, role: r.role, text: r.text, createdAt: r.created_at,
})

export async function createConversation(
  db: D1Database,
  seed: { kind: SeedKind; ref: string | null; openingQuestion: string },
): Promise<Conversation> {
  const id = uid()
  const t = nowIso()
  await db
    .prepare('INSERT INTO conversations (id, seed_kind, seed_ref, opening_question, created_at) VALUES (?,?,?,?,?)')
    .bind(id, seed.kind, seed.ref, seed.openingQuestion, t)
    .run()
  await addMessage(db, id, 'partner', seed.openingQuestion)
  return (await getConversationRow(db, id))!
}

async function getConversationRow(db: D1Database, id: string): Promise<Conversation | null> {
  const r = await db.prepare('SELECT * FROM conversations WHERE id = ?').bind(id).first()
  return r ? toConversation(r) : null
}

export async function addMessage(db: D1Database, conversationId: string, role: 'partner' | 'him', text: string): Promise<Message> {
  const id = uid()
  const t = nowIso()
  await db
    .prepare(`INSERT INTO messages (id, conversation_id, role, text, created_at, seq)
              VALUES (?,?,?,?,?, (SELECT COALESCE(MAX(seq),0)+1 FROM messages WHERE conversation_id = ?))`)
    .bind(id, conversationId, role, text, t, conversationId)
    .run()
  return { id, conversationId, role, text, createdAt: t }
}

export async function getConversation(db: D1Database, id: string): Promise<(Conversation & { messages: Message[] }) | null> {
  const c = await getConversationRow(db, id)
  if (!c) return null
  const { results } = await db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY seq').bind(id).all()
  return { ...c, messages: results.map(toMessage) }
}

export async function endConversation(db: D1Database, id: string, storyId: string): Promise<void> {
  await db.prepare('UPDATE conversations SET ended_at = ?, story_id = ? WHERE id = ?').bind(nowIso(), storyId, id).run()
}

export async function setNoPushback(db: D1Database, id: string, on: boolean): Promise<void> {
  await db.prepare('UPDATE conversations SET no_pushback = ? WHERE id = ?').bind(on ? 1 : 0, id).run()
}

export async function usedSeedRefs(db: D1Database, kind: SeedKind): Promise<string[]> {
  const { results } = await db.prepare('SELECT seed_ref FROM conversations WHERE seed_kind = ? AND seed_ref IS NOT NULL').bind(kind).all()
  return results.map((r: Row) => r.seed_ref)
}
