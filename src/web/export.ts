import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx'
import { saveAs } from 'file-saver'

export type Block = { kind: 'title' | 'heading' | 'subheading' | 'para'; text: string }

const paras = (text: string): Block[] =>
  text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t) => ({ kind: 'para', text: t }))

export function storyBlocks(story: { title: string; text: string }): Block[] {
  return [{ kind: 'title', text: story.title || 'Untitled story' }, ...paras(story.text)]
}

export function chapterBlocks(chapter: { title: string; draftText: string }): Block[] {
  return [{ kind: 'title', text: chapter.title }, ...paras(chapter.draftText)]
}

export function themeBlocks(themeName: string, paragraphs: string[]): Block[] {
  return [{ kind: 'title', text: `What I think about ${themeName}` }, ...paragraphs.flatMap(paras)]
}

export function wholeBookBlocks(book: {
  chapters: { title: string; draftText: string }[]
  stories: { title: string; text: string }[]
  syntheses: { themeName: string; paragraphs: string[] }[]
}): Block[] {
  const out: Block[] = [{ kind: 'title', text: 'My Book' }]
  for (const ch of book.chapters) out.push({ kind: 'heading', text: ch.title }, ...paras(ch.draftText))
  if (book.stories.length) {
    out.push({ kind: 'heading', text: 'Stories' })
    for (const s of book.stories) out.push({ kind: 'subheading', text: s.title || 'Untitled story' }, ...paras(s.text))
  }
  if (book.syntheses.length) {
    out.push({ kind: 'heading', text: 'What I think' })
    for (const y of book.syntheses) out.push({ kind: 'subheading', text: y.themeName }, ...y.paragraphs.flatMap(paras))
  }
  return out
}

export function toDocument(blocks: Block[]): Document {
  const children = blocks.map((b) => {
    if (b.kind === 'title') return new Paragraph({ text: b.text, heading: HeadingLevel.TITLE, spacing: { after: 300 } })
    if (b.kind === 'heading') return new Paragraph({ text: b.text, heading: HeadingLevel.HEADING_1, pageBreakBefore: true, spacing: { after: 240 } })
    if (b.kind === 'subheading') return new Paragraph({ text: b.text, heading: HeadingLevel.HEADING_2, spacing: { before: 240, after: 120 } })
    return new Paragraph({ children: [new TextRun({ text: b.text, size: 26, font: 'Georgia' })], spacing: { after: 200, line: 360 } })
  })
  return new Document({ creator: 'My Book', sections: [{ children }] })
}

const safeName = (s: string) => s.replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-').slice(0, 60) || 'my-book'

export async function downloadDocx(blocks: Block[], filename: string): Promise<void> {
  const blob = await Packer.toBlob(toDocument(blocks))
  saveAs(blob, `${safeName(filename)}.docx`)
}
