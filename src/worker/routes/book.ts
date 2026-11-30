import { Hono } from 'hono'
import type { AppBindings } from '../env'
import type { ChapterItem, SynthesisBody } from '../../shared/types'
import { createChapter, getChapter, getChapterItems, listChapterVersions, listChapters, saveChapterVersion, setChapterItems, setChapterOrder, softDeleteChapter, updateChapter, updateChapterDraft } from '../db/chapters'
import { getArticle } from '../db/articles'
import { getComment } from '../db/comments'
import { getStory } from '../db/stories'
import { getSynthesisVersion, latestSynthesis, listSynthesisVersions, saveSynthesis } from '../db/syntheses'
import { getTheme, itemsForTheme, listThemesWithCounts, mergeThemes, renameTheme } from '../db/themes'
import { aiErrorResponse, callClaude, callClaudeJson } from '../ai/client'
import { CHAPTER_DRAFT, SYNTHESIS } from '../ai/instructions'

export const bookRoutes = new Hono<AppBindings>()

export const SYNTHESIS_INPUT_MAX = 24000
const PIECE_MAX = 6000

type Piece = { ref: string; kind: 'comment' | 'story'; text: string; title: string; createdAt: string; label?: string }

async function gatherPieces(db: D1Database, themeId: string): Promise<Piece[]> {
  const items = await itemsForTheme(db, themeId)
  const pieces: Piece[] = []
  for (const it of items) {
    if (it.kind === 'article') {
      const a = await getArticle(db, it.id)
      const { results } = await db
        .prepare('SELECT id, text, created_at FROM comments WHERE article_id = ? AND deleted_at IS NULL')
        .bind(it.id)
        .all<{ id: string; text: string; created_at: string }>()
      for (const c of results) pieces.push({ ref: `comment:${c.id}`, kind: 'comment', text: c.text, title: a?.title ?? '', createdAt: c.created_at })
    } else {
      const s = await getStory(db, it.id)
      if (s && s.status === 'final') pieces.push({ ref: `story:${s.id}`, kind: 'story', text: s.text, title: s.title, createdAt: s.updatedAt })
    }
  }
  // Keep the newest material when there is too much, then present it oldest-first so changes over time read naturally.
  pieces.sort((x, y) => y.createdAt.localeCompare(x.createdAt))
  const chosen: Piece[] = []
  let total = 0
  for (const p of pieces) {
    const text = p.text.slice(0, PIECE_MAX)
    const size = text.length + p.title.length + 40
    if (total + size > SYNTHESIS_INPUT_MAX) break
    chosen.push({ ...p, text })
    total += size
  }
  chosen.reverse()
  let cn = 0
  let sn = 0
  for (const p of chosen) p.label = p.kind === 'comment' ? `C${++cn}` : `S${++sn}`
  return chosen
}

async function resolveSources(db: D1Database, body: SynthesisBody | undefined) {
  const out: Record<string, { href: string; title: string }> = {}
  for (const ref of new Set(body?.paragraphs.flatMap((p) => p.sources) ?? [])) {
    const [kind, id] = ref.split(':')
    if (kind === 'comment') {
      const c = await getComment(db, id)
      const a = c ? await getArticle(db, c.articleId) : null
      if (a) out[ref] = { href: `/articles/${a.id}`, title: a.title }
    } else if (kind === 'story') {
      const s = await getStory(db, id)
      if (s) out[ref] = { href: `/stories/${s.id}`, title: s.title || 'Untitled story' }
    }
  }
  return out
}

const isSynthesisReply = (x: unknown): x is SynthesisBody =>
  Array.isArray((x as any)?.paragraphs) &&
  (x as any).paragraphs.every((p: any) => typeof p?.text === 'string' && Array.isArray(p?.sources))

bookRoutes.get('/themes', async (c) => c.json({ themes: await listThemesWithCounts(c.env.DB) }))

bookRoutes.get('/themes/:id', async (c) => {
  const db = c.env.DB
  const theme = await getTheme(db, c.req.param('id'))
  if (!theme) return c.json({ error: 'not_found' }, 404)
  const items = []
  for (const it of await itemsForTheme(db, theme.id)) {
    if (it.kind === 'article') {
      const a = await getArticle(db, it.id)
      if (a) items.push({ kind: 'article', id: a.id, title: a.title, excerpt: a.summary ?? '' })
    } else {
      const s = await getStory(db, it.id)
      if (s) items.push({ kind: 'story', id: s.id, title: s.title || 'Untitled story', excerpt: s.text.slice(0, 160) })
    }
  }
  const synthesis = await latestSynthesis(db, theme.id)
  return c.json({ theme, items, synthesis, versions: await listSynthesisVersions(db, theme.id), sources: await resolveSources(db, synthesis?.body) })
})

bookRoutes.get('/themes/:id/versions/:version', async (c) => {
  const s = await getSynthesisVersion(c.env.DB, c.req.param('id'), Number(c.req.param('version')))
  if (!s) return c.json({ error: 'not_found' }, 404)
  return c.json({ synthesis: s, sources: await resolveSources(c.env.DB, s.body) })
})

bookRoutes.patch('/themes/:id', async (c) => {
  const body = await c.req.json<{ name?: string }>().catch(() => ({}) as { name?: string })
  const name = (body.name ?? '').trim()
  if (!name) return c.json({ error: 'empty' }, 400)
  try {
    await renameTheme(c.env.DB, c.req.param('id'), name)
  } catch {
    return c.json({ error: 'name_taken' }, 409)
  }
  return c.json({ ok: true })
})

bookRoutes.post('/themes/:id/merge', async (c) => {
  const body = await c.req.json<{ intoId?: string }>().catch(() => ({}) as { intoId?: string })
  if (!body.intoId || !(await getTheme(c.env.DB, body.intoId))) return c.json({ error: 'bad_request' }, 400)
  await mergeThemes(c.env.DB, c.req.param('id'), body.intoId)
  return c.json({ ok: true })
})

bookRoutes.post('/themes/:id/synthesize', async (c) => {
  const db = c.env.DB
  const theme = await getTheme(db, c.req.param('id'))
  if (!theme) return c.json({ error: 'not_found' }, 404)
  const pieces = await gatherPieces(db, theme.id)
  if (pieces.length === 0) return c.json({ error: 'nothing_yet' }, 400)
  const material = pieces
    .map((p) => `${p.label} — ${p.kind === 'comment' ? `his comment on "${p.title}"` : `his story "${p.title}"`}:\n${p.text}`)
    .join('\n\n')
  let reply: SynthesisBody
  try {
    reply = await callClaudeJson(c.env, {
      tier: 'large', purpose: 'synthesis', system: SYNTHESIS, maxTokens: 8000,
      messages: [{ role: 'user', content: `Theme: ${theme.name}\n\n${material}` }],
    }, isSynthesisReply)
  } catch (e) {
    return aiErrorResponse(c, e)
  }
  const byLabel = new Map(pieces.map((p) => [p.label!, p.ref]))
  const paragraphs = reply.paragraphs
    .map((p) => ({ text: p.text.trim(), sources: [...new Set(p.sources.map((l) => byLabel.get(String(l).trim())).filter((r): r is string => !!r))] }))
    .filter((p) => p.text && p.sources.length > 0)
  if (paragraphs.length === 0) return c.json({ error: 'ai_unavailable' }, 502)
  const synthesis = await saveSynthesis(db, theme.id, { paragraphs })
  return c.json({ synthesis, sources: await resolveSources(db, synthesis.body) })
})

// ---- Chapters ----

export const CHAPTER_INPUT_MAX = 30000

async function chapterItemTexts(db: D1Database, items: ChapterItem[]) {
  const out: { kind: ChapterItem['kind']; id: string; title: string; text: string }[] = []
  for (const it of items) {
    if (it.kind === 'story') {
      const s = await getStory(db, it.id)
      if (s) out.push({ kind: 'story', id: s.id, title: s.title || 'Untitled story', text: s.text })
    } else {
      const theme = await getTheme(db, it.id)
      const syn = theme ? await latestSynthesis(db, theme.id) : null
      if (theme) out.push({ kind: 'synthesis', id: theme.id, title: `What I think about ${theme.name}`, text: syn?.body.paragraphs.map((p) => p.text).join('\n\n') ?? '' })
    }
  }
  return out
}

bookRoutes.get('/chapters', async (c) => c.json({ items: await listChapters(c.env.DB) }))

bookRoutes.post('/chapters', async (c) => {
  const body = await c.req.json<{ title?: string }>().catch(() => ({}) as { title?: string })
  const title = (body.title ?? '').trim()
  if (!title) return c.json({ error: 'empty' }, 400)
  return c.json({ chapter: await createChapter(c.env.DB, title.slice(0, 200)) })
})

bookRoutes.put('/chapters/order', async (c) => {
  const body = await c.req.json<{ ids?: string[] }>().catch(() => ({}) as { ids?: string[] })
  if (!Array.isArray(body.ids)) return c.json({ error: 'bad_request' }, 400)
  await setChapterOrder(c.env.DB, body.ids.map(String))
  return c.json({ ok: true })
})

bookRoutes.get('/chapters/:id', async (c) => {
  const db = c.env.DB
  const chapter = await getChapter(db, c.req.param('id'))
  if (!chapter) return c.json({ error: 'not_found' }, 404)
  const items = await chapterItemTexts(db, await getChapterItems(db, chapter.id))
  return c.json({ chapter, items: items.map(({ kind, id, title }) => ({ kind, id, title })), versions: await listChapterVersions(db, chapter.id) })
})

bookRoutes.patch('/chapters/:id', async (c) => {
  const body = await c.req.json<{ title?: string; draftText?: string }>().catch(() => ({}) as { title?: string; draftText?: string })
  await updateChapter(c.env.DB, c.req.param('id'), {
    title: typeof body.title === 'string' && body.title.trim() ? body.title.trim() : undefined,
    draftText: typeof body.draftText === 'string' ? body.draftText : undefined,
  })
  return c.json({ ok: true })
})

bookRoutes.put('/chapters/:id/items', async (c) => {
  const body = await c.req.json<{ items?: ChapterItem[] }>().catch(() => ({}) as { items?: ChapterItem[] })
  const items = (body.items ?? []).filter((i) => (i.kind === 'story' || i.kind === 'synthesis') && typeof i.id === 'string')
  await setChapterItems(c.env.DB, c.req.param('id'), items)
  return c.json({ ok: true })
})

bookRoutes.post('/chapters/:id/draft', async (c) => {
  const db = c.env.DB
  const chapter = await getChapter(db, c.req.param('id'))
  if (!chapter) return c.json({ error: 'not_found' }, 404)
  const pieces = (await chapterItemTexts(db, await getChapterItems(db, chapter.id))).filter((p) => p.text.trim())
  if (pieces.length === 0) return c.json({ error: 'nothing_yet' }, 400)
  let material = ''
  for (const p of pieces) {
    const block = `--- ${p.title} ---\n${p.text}\n\n`
    if (material.length + block.length > CHAPTER_INPUT_MAX) { material += block.slice(0, CHAPTER_INPUT_MAX - material.length); break }
    material += block
  }
  let text: string
  try {
    ;({ text } = await callClaude(c.env, {
      tier: 'large', purpose: 'chapter_draft', system: CHAPTER_DRAFT, maxTokens: 14000,
      messages: [{ role: 'user', content: `Chapter title: ${chapter.title}\n\nThe pieces, in the order he chose:\n\n${material}` }],
    }))
  } catch (e) {
    return aiErrorResponse(c, e)
  }
  if (!text.trim()) return c.json({ error: 'ai_unavailable' }, 502)
  if (chapter.draftText.trim()) await saveChapterVersion(db, chapter.id, chapter.draftText)
  await updateChapterDraft(db, chapter.id, text.trim())
  return c.json({ chapter: await getChapter(db, chapter.id) })
})

bookRoutes.delete('/chapters/:id', async (c) => {
  await softDeleteChapter(c.env.DB, c.req.param('id'))
  return c.json({ ok: true })
})
