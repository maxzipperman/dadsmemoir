import { env } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import { authedCall } from './helpers'
import { createStory, softDeleteStory } from '../../src/worker/db/stories'
import { recordUsage } from '../../src/worker/db/usage'

describe('account export and usage', () => {
  it('includes removed items in the full download, and no sign-in secrets', async () => {
    const s = await createStory(env.DB, { title: 'Gone', text: 'removed text', conversationId: null, needsReview: false })
    await softDeleteStory(env.DB, s.id)
    const d = await (await authedCall('/api/export')).json<any>()
    expect(d.stories.map((x: any) => x.id)).toContain(s.id)
    expect(d.sessions).toBeUndefined()
    expect(d.login_codes).toBeUndefined()
    expect(d.ai_usage).toBeUndefined()
    expect(d.exportedAt).toBeTruthy()
  })

  it('reports this month\'s helper spending against the budget', async () => {
    await env.DB.prepare('DELETE FROM ai_usage').run()
    await recordUsage(env.DB, { month: new Date().toISOString().slice(0, 7), tier: 'large', purpose: 'x', inputTokens: 1, outputTokens: 1, costUsd: 4.2 })
    expect(await (await authedCall('/api/usage')).json()).toEqual({ spentUsd: 4.2, budgetUsd: 20 })
  })
})
