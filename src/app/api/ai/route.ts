import Anthropic from '@anthropic-ai/sdk'
import { NextResponse } from 'next/server'

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

export async function POST(request: Request) {
  try {
    const { action, content } = await request.json()

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    }

    let prompt: string
    let systemPrompt: string

    switch (action) {
      case 'simplify':
        systemPrompt = `You are helping a 75-year-old man write his memoirs. Your job is to take writing prompts and make them easier to answer. The simpler version should:
- Be more specific and concrete
- Break down complex questions into smaller parts
- Use simple, clear language
- Be warm and encouraging
Only return the simplified prompt, nothing else.`
        prompt = `Please simplify this writing prompt to make it easier to answer:\n\n"${content}"`
        break

      case 'summarize':
        systemPrompt = `You are helping a 75-year-old man preserve his memoirs. Create a brief, heartfelt summary of what he wrote. The summary should:
- Be 2-3 sentences maximum
- Capture the main theme or story
- Be written in third person
- Feel warm and respectful
Only return the summary, nothing else.`
        prompt = `Please summarize this memoir entry:\n\n${content}`
        break

      case 'polish':
        systemPrompt = `You are a gentle editor helping a 75-year-old man polish his memoir writing. Your job is to lightly edit for clarity while preserving his authentic voice. You should:
- Fix obvious grammar and spelling errors
- Improve sentence flow where needed
- Keep his unique expressions and personality
- NOT change his vocabulary to sound more sophisticated
- NOT add content he didn't write
- NOT make it sound academic or formal
Return only the polished text, nothing else.`
        prompt = `Please lightly polish this memoir entry while keeping the author's voice:\n\n${content}`
        break

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const message = await anthropic.messages.create({
      model: 'claude-sonnet-4-20250514',
      max_tokens: 1024,
      system: systemPrompt,
      messages: [
        {
          role: 'user',
          content: prompt,
        },
      ],
    })

    const result = message.content[0].type === 'text' ? message.content[0].text : ''

    return NextResponse.json({ result })
  } catch (error) {
    console.error('AI API error:', error)
    return NextResponse.json(
      { error: 'Failed to process AI request' },
      { status: 500 }
    )
  }
}
