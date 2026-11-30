import { env } from 'cloudflare:test'
import { describe, expect, it } from 'vitest'
import { buildContext } from '../../src/worker/ai/context'
import { indexItem } from '../../src/worker/db/search'
import { setProfile } from '../../src/worker/db/profile'

describe('buildContext', () => {
  it('includes the profile and related items, within 8,000 characters', async () => {
    await setProfile(env.DB, 'Grew up in Albany. Father worked at the plant.')
    for (let i = 0; i < 50; i++) await indexItem(env.DB, 'story', `s${i}`, `Story ${i}`, `the plant ${'and more words '.repeat(400)}`)
    const ctx = await buildContext(env.DB, { query: 'plant' })
    expect(ctx.length).toBeLessThanOrEqual(8000)
    expect(ctx).toContain('Grew up in Albany')
    expect(ctx).toContain('Things he has saved or written that may be related:')
    expect(ctx).toMatch(/\[story s\d+\]/)
  })
})
