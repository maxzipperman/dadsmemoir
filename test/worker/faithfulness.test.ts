import { describe, expect, it } from 'vitest'
import { faithfulnessScore } from '../../src/worker/ai/faithfulness'

describe('faithfulnessScore', () => {
  it('is 1 when the story uses only his words', () => {
    expect(faithfulnessScore('we drove to Albany in 1962', 'We drove to Albany in 1962.')).toBe(1)
  })
  it('drops below 0.85 when new details are added', () => {
    expect(faithfulnessScore('we drove to Albany in 1962', 'We drove to Albany in 1962, and my brother cried at the funeral.')).toBeLessThan(0.85)
  })
})
