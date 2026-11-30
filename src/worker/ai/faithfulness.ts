const STOP = new Set(('the and but for nor yet with from that this those these then than was were are has had have his her him she they them their there here what when where which who whom why how into onto over under about after before again also just very really our ours your yours its not all any some each every one two out off down upon who would could should will shall can may might must been being did does doing done get got only own same such too more most other '
  + 'it\'s i\'m we\'re they\'re that\'s there\'s don\'t didn\'t wasn\'t').split(/\s+/))

const tokens = (s: string) =>
  (s.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? []).map((t) => t.replace(/^'+|'+$/g, '')).filter((t) => t.length >= 3 && !STOP.has(t))

/** Share of the story's meaningful words that he actually said. 1 = nothing new was added. */
export function faithfulnessScore(source: string, output: string): number {
  const src = new Set(tokens(source))
  const out = tokens(output)
  if (out.length === 0) return 1
  return out.filter((t) => src.has(t)).length / out.length
}

export const FAITHFUL_ENOUGH = 0.85
