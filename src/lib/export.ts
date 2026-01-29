import { Document, Packer, Paragraph, TextRun, HeadingLevel } from 'docx'
import { saveAs } from 'file-saver'

interface Tag {
  id: string
  name: string
}

interface Prompt {
  prompt_text: string
}

interface Entry {
  custom_prompt: string | null
  title: string | null
  link_url: string | null
  content: string
  created_at: string
}

type EntryWithRelations = Entry & {
  prompt?: Prompt | null
  tags?: Tag[]
}

export async function exportToDocx(entry: EntryWithRelations) {
  const prompt = entry.custom_prompt || entry.prompt?.prompt_text || 'No prompt'
  const title = entry.title || prompt
  const date = new Date(entry.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const children: Paragraph[] = [
    new Paragraph({
      text: title,
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      text: date,
      spacing: { after: 400 },
    }),
  ]

  // Add prompt if different from title
  if (!entry.title || entry.title !== prompt) {
    children.push(
      new Paragraph({
        text: 'Prompt:',
        heading: HeadingLevel.HEADING_2,
      }),
      new Paragraph({
        spacing: { after: 400 },
        children: [
          new TextRun({
            text: prompt,
            italics: true,
          }),
        ],
      })
    )
  }

  // Add link if present
  if (entry.link_url) {
    children.push(
      new Paragraph({
        spacing: { after: 400 },
        children: [
          new TextRun({
            text: 'Link: ',
            bold: true,
          }),
          new TextRun({
            text: entry.link_url,
          }),
        ],
      })
    )
  }

  children.push(
    new Paragraph({
      text: '',
      spacing: { after: 200 },
    }),
    ...entry.content.split('\n').map(
      (line) =>
        new Paragraph({
          text: line,
          spacing: { after: 200 },
        })
    )
  )

  if (entry.tags && entry.tags.length > 0) {
    children.push(
      new Paragraph({
        text: '',
        spacing: { before: 400 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Tags: ${entry.tags.map((t) => t.name).join(', ')}`,
            italics: true,
            size: 20,
          }),
        ],
      })
    )
  }

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const filename = `memoir-${date.replace(/,?\s+/g, '-').toLowerCase()}.docx`
  saveAs(blob, filename)
}

export async function exportAllToDocx(entries: EntryWithRelations[]) {
  const children: Paragraph[] = [
    new Paragraph({
      text: "Dad's Memoirs",
      heading: HeadingLevel.TITLE,
    }),
    new Paragraph({
      text: `Complete Collection - ${entries.length} entries`,
      spacing: { after: 600 },
    }),
  ]

  entries.forEach((entry, index) => {
    const prompt = entry.custom_prompt || entry.prompt?.prompt_text || 'No prompt'
    const title = entry.title || prompt
    const date = new Date(entry.created_at).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })

    children.push(
      new Paragraph({
        text: entry.title ? `${title}` : `Entry ${index + 1}`,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 600 },
      }),
      new Paragraph({
        text: date,
        spacing: { after: 200 },
      }),
      new Paragraph({
        children: [
          new TextRun({
            text: `Prompt: "${prompt}"`,
            italics: true,
          }),
        ],
        spacing: { after: 400 },
      })
    )

    // Add link if present
    if (entry.link_url) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: 'Link: ',
              bold: true,
            }),
            new TextRun({
              text: entry.link_url,
            }),
          ],
          spacing: { after: 400 },
        })
      )
    }

    children.push(
      ...entry.content.split('\n').map(
        (line) =>
          new Paragraph({
            text: line,
            spacing: { after: 200 },
          })
      )
    )

    if (entry.tags && entry.tags.length > 0) {
      children.push(
        new Paragraph({
          children: [
            new TextRun({
              text: `Tags: ${entry.tags.map((t) => t.name).join(', ')}`,
              italics: true,
              size: 20,
            }),
          ],
          spacing: { before: 200, after: 400 },
        })
      )
    }

    // Add separator between entries (except for last one)
    if (index < entries.length - 1) {
      children.push(
        new Paragraph({
          text: '─'.repeat(50),
          spacing: { before: 400, after: 400 },
        })
      )
    }
  })

  const doc = new Document({
    sections: [
      {
        properties: {},
        children,
      },
    ],
  })

  const blob = await Packer.toBlob(doc)
  const today = new Date().toISOString().split('T')[0]
  saveAs(blob, `dads-memoirs-complete-${today}.docx`)
}

export async function copyToClipboard(entry: EntryWithRelations) {
  const prompt = entry.custom_prompt || entry.prompt?.prompt_text || 'No prompt'
  const title = entry.title || "Dad's Memoirs"
  const date = new Date(entry.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  let text = `${title} - ${date}

Prompt: "${prompt}"
`

  if (entry.link_url) {
    text += `\nLink: ${entry.link_url}\n`
  }

  text += `
${entry.content}
`

  if (entry.tags && entry.tags.length > 0) {
    text += `\nTags: ${entry.tags.map((t) => t.name).join(', ')}`
  }

  await navigator.clipboard.writeText(text.trim())

  // Show a brief notification (optional - we'll let the UI handle this)
  return true
}
