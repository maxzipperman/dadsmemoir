import { NextResponse } from 'next/server'

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434'

// Model options - can be overridden in .env.local
const FAST_MODEL = process.env.OLLAMA_MODEL_FAST || 'llama3.2:3b'
const QUALITY_MODEL = process.env.OLLAMA_MODEL_QUALITY || 'llama3.1:8b'

export async function POST(request: Request) {
  try {
    const { action, content, quality = 'fast' } = await request.json()

    if (!content) {
      return NextResponse.json({ error: 'Content is required' }, { status: 400 })
    }

    const model = quality === 'quality' ? QUALITY_MODEL : FAST_MODEL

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

      case 'generate_prompts':
        systemPrompt = `You are helping a 75-year-old man write his memoirs by creating thoughtful writing prompts. Generate 5 specific, personal prompts based on the topic provided. The prompts should:
- Be specific and evocative (not generic)
- Encourage storytelling and personal reflection
- Be warm and inviting
- Cover different angles of the topic
Return ONLY a JSON array of 5 prompt strings, like: ["prompt 1", "prompt 2", "prompt 3", "prompt 4", "prompt 5"]`
        prompt = `Generate 5 memoir writing prompts about: ${content}`
        break

      case 'generate_from_writing':
        systemPrompt = `You are helping a 75-year-old man continue writing his memoirs. Based on what he has already written, suggest 5 follow-up prompts that would help him explore related memories. The prompts should:
- Reference specific people, places, or events from his writing
- Encourage him to go deeper into stories he's started
- Explore related time periods or themes
- Be warm and encouraging
- NOT repeat topics he's already covered thoroughly
Return ONLY a JSON array of 5 prompt strings, like: ["prompt 1", "prompt 2", "prompt 3", "prompt 4", "prompt 5"]`
        prompt = `Based on these memoir entries, suggest 5 follow-up prompts:\n\n${content}`
        break

      default:
        return NextResponse.json({ error: 'Invalid action' }, { status: 400 })
    }

    const response = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        stream: false,
      }),
    })

    if (!response.ok) {
      const errorText = await response.text()
      console.error('Ollama error:', errorText)

      // Check if model is not found
      if (errorText.includes('not found')) {
        return NextResponse.json(
          { error: `Model "${model}" not found. Run: ollama pull ${model}` },
          { status: 503 }
        )
      }

      return NextResponse.json(
        { error: 'AI service unavailable. Make sure Ollama is running.' },
        { status: 503 }
      )
    }

    const data = await response.json()
    const result = data.message?.content || ''

    return NextResponse.json({ result, model })
  } catch (error) {
    console.error('AI API error:', error)

    // Check if it's a connection error (Ollama not running)
    if (error instanceof Error && error.message.includes('fetch')) {
      return NextResponse.json(
        { error: 'Cannot connect to Ollama. Make sure it is running (ollama serve).' },
        { status: 503 }
      )
    }

    return NextResponse.json(
      { error: 'Failed to process AI request' },
      { status: 500 }
    )
  }
}
