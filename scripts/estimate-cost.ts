// Estimates the monthly AI cost of a "heavy" month of use.
//
//   node --experimental-strip-types scripts/estimate-cost.ts
//       Rough estimate from text length (about 4 characters per token). No API calls.
//
//   ANTHROPIC_API_KEY=... MODEL_LARGE=... MODEL_SMALL=... node --experimental-strip-types scripts/estimate-cost.ts --live
//       Sends one heavy day's worth of real requests and measures the actual tokens used.
//
// Prices (USD per million tokens) come from PRICE_LARGE_IN, PRICE_LARGE_OUT, PRICE_SMALL_IN, PRICE_SMALL_OUT.
import * as I from '../src/worker/ai/instructions.ts'

type Call = { tier: 'large' | 'small'; system: string; user: string; maxOut: number; expectOut: number }

const SAMPLE = 'and then we drove down to the river where my father worked'.split(' ')
const words = (n: number) => Array.from({ length: n }, (_, i) => SAMPLE[i % SAMPLE.length]).join(' ')
const context = words(1200) // profile + related items (about 8,000 characters)

// One heavy day: 3 articles saved with reactions, 2 conversations of 10 answers each (finished into stories),
// 1 topic written up, 1 chapter drafted, plus background topic filing and profile updates.
function heavyDay(): Call[] {
  const calls: Call[] = []
  for (let i = 0; i < 3; i++) calls.push({ tier: 'small', system: I.ARTICLE_ENRICH, user: words(1500), maxOut: 300, expectOut: 80 })
  for (let conv = 0; conv < 2; conv++) {
    for (let turn = 1; turn <= 10; turn++) {
      calls.push({ tier: 'large', system: `${I.INTERVIEWER}\n\n${context}`, user: words(80 * turn * 2), maxOut: 300, expectOut: 60 })
    }
    calls.push({ tier: 'large', system: I.STORY_ASSEMBLY, user: words(900), maxOut: 4000, expectOut: 1100 })
    calls.push({ tier: 'small', system: I.STORY_ENRICH, user: words(1000), maxOut: 200, expectOut: 40 })
    calls.push({ tier: 'small', system: I.PROFILE_UPDATE, user: words(1400), maxOut: 800, expectOut: 500 })
  }
  calls.push({ tier: 'large', system: I.SYNTHESIS, user: words(4000), maxOut: 2500, expectOut: 900 })
  calls.push({ tier: 'large', system: I.CHAPTER_DRAFT, user: words(5000), maxOut: 8000, expectOut: 3500 })
  return calls
}

const price = (name: string): number | null => {
  const raw = process.env[name]
  const v = Number(raw)
  return raw && Number.isFinite(v) ? v : null
}

async function liveTokens(c: Call): Promise<{ input: number; output: number }> {
  const model = c.tier === 'large' ? process.env.MODEL_LARGE : process.env.MODEL_SMALL
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': process.env.ANTHROPIC_API_KEY ?? '', 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model, max_tokens: Math.max(c.maxOut, 2048), system: c.system, messages: [{ role: 'user', content: c.user }],
      output_config: { effort: c.tier === 'small' || c.maxOut <= 300 ? 'low' : 'medium' } }),
  })
  if (!res.ok) throw new Error(`API ${res.status}: ${await res.text()}`)
  const d = (await res.json()) as { usage: { input_tokens: number; output_tokens: number } }
  return { input: d.usage.input_tokens, output: d.usage.output_tokens }
}

// Models think before answering and thinking is billed as output. Rough allowance per call:
// short, low-effort calls (topics, interview questions) and longer medium-effort ones (stories, write-ups, chapters).
const thinkingAllowance = (c: Call) => (c.tier === 'small' || c.maxOut <= 300 ? 300 : 1500)

const live = process.argv.includes('--live')
const totals = { large: { input: 0, output: 0 }, small: { input: 0, output: 0 } }
for (const c of heavyDay()) {
  const t = live ? await liveTokens(c) : { input: Math.ceil((c.system.length + c.user.length) / 4), output: c.expectOut + thinkingAllowance(c) }
  totals[c.tier].input += t.input
  totals[c.tier].output += t.output
}

console.log(`${live ? 'Measured' : 'Rough'} tokens for one heavy day:`)
console.log(`  large: ${totals.large.input.toLocaleString()} in, ${totals.large.output.toLocaleString()} out`)
console.log(`  small: ${totals.small.input.toLocaleString()} in, ${totals.small.output.toLocaleString()} out`)
const p = { li: price('PRICE_LARGE_IN'), lo: price('PRICE_LARGE_OUT'), si: price('PRICE_SMALL_IN'), so: price('PRICE_SMALL_OUT') }
if (p.li === null || p.lo === null || p.si === null || p.so === null) {
  console.log('\nSet PRICE_LARGE_IN, PRICE_LARGE_OUT, PRICE_SMALL_IN, PRICE_SMALL_OUT (USD per million tokens) to see dollars.')
} else {
  const day = (totals.large.input * p.li + totals.large.output * p.lo + totals.small.input * p.si + totals.small.output * p.so) / 1e6
  console.log(`\nOne heavy day: $${day.toFixed(2)}   Thirty heavy days: $${(day * 30).toFixed(2)}   (budget: $20)`)
  console.log('The site caches the interviewer instructions, so real conversation costs run lower than this.')
}
