import { describe, expect, it } from 'vitest'
import { Packer } from 'docx'
import { chapterBlocks, toDocument, wholeBookBlocks } from '../../src/web/export'

describe('Word export', () => {
  it('puts the chapter title first, then its paragraphs', async () => {
    const blocks = chapterBlocks({ title: 'Growing up', draftText: 'First paragraph.\n\nSecond paragraph.' })
    expect(blocks).toEqual([
      { kind: 'title', text: 'Growing up' },
      { kind: 'para', text: 'First paragraph.' },
      { kind: 'para', text: 'Second paragraph.' },
    ])
    const buf = await Packer.toBuffer(toDocument(blocks))
    expect(buf.byteLength).toBeGreaterThan(1000)
  })

  it('builds the whole book with chapters in order', () => {
    const blocks = wholeBookBlocks({
      chapters: [{ title: 'One', draftText: 'a' }, { title: 'Two', draftText: 'b' }],
      stories: [{ title: 'Elm Street', text: 'We lived there.' }],
      syntheses: [{ themeName: 'Work', paragraphs: ['Unions mattered.'] }],
    })
    const headings = blocks.filter((b) => b.kind !== 'para').map((b) => b.text)
    expect(headings).toEqual(['My Book', 'One', 'Two', 'Stories', 'Elm Street', 'What I think', 'Work'])
  })
})
