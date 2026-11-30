import { Hono } from 'hono'
import type { AppBindings } from '../env'
import { endConversation, getConversation } from '../db/conversations'
import { createStory, getStory, listStories, softDeleteStory, updateStory } from '../db/stories'
import { indexItem, removeFromIndex } from '../db/search'
import { themesForItem } from '../db/themes'
import { AiUnavailableError, BudgetExhaustedError, callClaudeJson } from '../ai/client'
import { FAITHFUL_ENOUGH, faithfulnessScore } from '../ai/faithfulness'
import { STORY_ASSEMBLY } from '../ai/instructions'
import { enrichStory, updateProfile } from '../ai/enrich'
import { runInBackground } from '../background'

export const storyRoutes = new Hono<AppBindings>()

const isAssembled = (x: unknown): x is { title: string; text: string } =>
  typeof (x as any)?.title === 'string' && typeof (x as any)?.text === 'string' && (x as any).text.trim().length > 0

const untitled = () => `Untitled story (${new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })})`

storyRoutes.post('/conversations/:id/finish', async (c) => {
  const conv = await getConversation(c.env.DB, c.req.param('id'))
  if (!conv) return c.json({ error: 'not_found' }, 404)
  if (conv.storyId) {
    const existing = await getStory(c.env.DB, conv.storyId)
    if (existing) return c.json({ story: existing })
  }
  const answers = conv.messages.filter((m) => m.role === 'him').map((m) => m.text.trim()).filter(Boolean)
  const questions = conv.messages.filter((m) => m.role === 'partner').map((m) => m.text)
  const raw = answers.join('\n\n')
  let title = untitled()
  let text = raw
  let needsReview = false
  if (answers.length > 0) {
    try {
      const out = await callClaudeJson(c.env, {
        tier: 'large', purpose: 'story_assembly', system: STORY_ASSEMBLY, maxTokens: 10000,
        messages: [{
          role: 'user',
          content: `Questions he was answering (for context only, not his words):\n${questions.map((q) => `- ${q}`).join('\n')}\n\nHis answers, in order:\n${answers.map((a, i) => `[${i + 1}] ${a}`).join('\n\n')}`,
        }],
      }, isAssembled)
      title = out.title.trim().slice(0, 120) || title
      text = out.text.trim()
      needsReview = faithfulnessScore(`${raw}\n${questions.join('\n')}`, text) < FAITHFUL_ENOUGH
    } catch (e) {
      if (!(e instanceof BudgetExhaustedError || e instanceof AiUnavailableError)) throw e
    }
  }
  const story = await createStory(c.env.DB, { title, text, conversationId: conv.id, needsReview })
  await endConversation(c.env.DB, conv.id, story.id)
  await indexItem(c.env.DB, 'story', story.id, story.title, story.text)
  return c.json({ story })
})

storyRoutes.get('/stories', async (c) => {
  const status = c.req.query('status')
  return c.json({ items: await listStories(c.env.DB, status === 'final' || status === 'draft' ? { status } : {}) })
})

storyRoutes.get('/stories/:id', async (c) => {
  const story = await getStory(c.env.DB, c.req.param('id'))
  if (!story) return c.json({ error: 'not_found' }, 404)
  const conv = story.conversationId ? await getConversation(c.env.DB, story.conversationId) : null
  const themes = await themesForItem(c.env.DB, 'story', story.id)
  return c.json({ story, transcript: conv?.messages.map((m) => ({ role: m.role, text: m.text })) ?? [], themes })
})

storyRoutes.patch('/stories/:id', async (c) => {
  const id = c.req.param('id')
  const before = await getStory(c.env.DB, id)
  if (!before) return c.json({ error: 'not_found' }, 404)
  const body = await c.req.json<{ title?: string; text?: string; status?: string }>().catch(() => ({}) as Record<string, string>)
  const status = body.status === 'final' || body.status === 'draft' ? body.status : undefined
  const story = (await updateStory(c.env.DB, id, {
    title: typeof body.title === 'string' ? body.title : undefined,
    text: typeof body.text === 'string' ? body.text : undefined,
    status,
  }))!
  await indexItem(c.env.DB, 'story', story.id, story.title, story.text)
  if (status === 'final' && before.status !== 'final') {
    runInBackground(c, Promise.all([enrichStory(c.env, id), updateProfile(c.env, id)]))
  }
  return c.json({ story })
})

storyRoutes.delete('/stories/:id', async (c) => {
  const id = c.req.param('id')
  await softDeleteStory(c.env.DB, id)
  await removeFromIndex(c.env.DB, 'story', id)
  return c.json({ ok: true })
})
