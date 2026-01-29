'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Prompt {
  id: string
  category: string
  prompt_text: string
  created_at: string
}

const CATEGORIES = [
  'Family History',
  'Career',
  'Life Lessons',
  '1950s',
  '1960s',
  '1970s',
  '1980s',
  '1990s',
  '2000s',
  '2010s',
  '2020s',
  'Parents',
  'Siblings',
  'Philosophy',
  'Politics',
  'Sports',
]

interface PromptSelectorProps {
  onSelectPrompt: (prompt: Prompt | null, customPrompt?: string, customLink?: string) => void
  onMakeEasier?: (prompt: string) => Promise<string>
  userId?: string
}

export default function PromptSelector({ onSelectPrompt, onMakeEasier, userId }: PromptSelectorProps) {
  const [mode, setMode] = useState<'random' | 'category' | 'browse' | 'custom' | 'ai'>('random')
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [currentPrompt, setCurrentPrompt] = useState<Prompt | null>(null)
  const [customPrompt, setCustomPrompt] = useState('')
  const [customLink, setCustomLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [makingEasier, setMakingEasier] = useState(false)
  const [aiTopic, setAiTopic] = useState('')
  const [aiGeneratedPrompts, setAiGeneratedPrompts] = useState<string[]>([])
  const [generatingPrompts, setGeneratingPrompts] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  const supabase = createClient()

  // Fetch prompts for browse mode
  useEffect(() => {
    if (mode === 'browse' && selectedCategory) {
      fetchPromptsByCategory(selectedCategory)
    }
  }, [mode, selectedCategory])

  const fetchPromptsByCategory = async (category: string) => {
    setLoading(true)
    const { data } = await supabase
      .from('prompts')
      .select('*')
      .eq('category', category)
      .order('prompt_text')

    setPrompts(data || [])
    setLoading(false)
  }

  const getRandomPrompt = async (category?: string) => {
    setLoading(true)
    let query = supabase.from('prompts').select('*')

    if (category) {
      query = query.eq('category', category)
    }

    const { data } = await query

    if (data && data.length > 0) {
      const randomIndex = Math.floor(Math.random() * data.length)
      const prompt = data[randomIndex]
      setCurrentPrompt(prompt)
      onSelectPrompt(prompt)
    }

    setLoading(false)
  }

  const handleMakeEasier = async () => {
    if (!currentPrompt || !onMakeEasier) return

    setMakingEasier(true)
    const easierPrompt = await onMakeEasier(currentPrompt.prompt_text)
    setCustomPrompt(easierPrompt)
    setMode('custom')
    setMakingEasier(false)
  }

  const handleUseCustomPrompt = () => {
    onSelectPrompt(null, customPrompt, customLink)
  }

  const handleSelectFromBrowse = (prompt: Prompt) => {
    setCurrentPrompt(prompt)
    onSelectPrompt(prompt)
  }

  const generatePromptsFromTopic = async () => {
    if (!aiTopic.trim()) return

    setGeneratingPrompts(true)
    setAiError(null)
    setAiGeneratedPrompts([])

    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_prompts', content: aiTopic }),
      })

      const data = await response.json()

      if (!response.ok || data.error) {
        setAiError(data.error || 'Failed to generate prompts')
        setGeneratingPrompts(false)
        return
      }

      // Parse the JSON array from the response
      try {
        const prompts = JSON.parse(data.result)
        if (Array.isArray(prompts)) {
          setAiGeneratedPrompts(prompts)
        }
      } catch {
        // If JSON parsing fails, try to extract prompts from text
        const lines = data.result.split('\n').filter((line: string) => line.trim())
        setAiGeneratedPrompts(lines.slice(0, 5))
      }
    } catch (error) {
      setAiError('Cannot connect to AI. Make sure Ollama is running.')
    }

    setGeneratingPrompts(false)
  }

  const generatePromptsFromWriting = async () => {
    if (!userId) return

    setGeneratingPrompts(true)
    setAiError(null)
    setAiGeneratedPrompts([])

    try {
      // Fetch user's recent entries
      const { data: entries } = await supabase
        .from('entries')
        .select('content, custom_prompt, title')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
        .limit(10)

      if (!entries || entries.length === 0) {
        setAiError('Write some entries first, then come back for personalized prompts!')
        setGeneratingPrompts(false)
        return
      }

      // Combine entries into context (limit to ~2000 chars to not overwhelm the model)
      const entrySummaries = entries.map((e, i) => {
        const title = e.title || e.custom_prompt || `Entry ${i + 1}`
        const preview = e.content?.substring(0, 200) || ''
        return `"${title}": ${preview}...`
      }).join('\n\n')

      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_from_writing', content: entrySummaries }),
      })

      const data = await response.json()

      if (!response.ok || data.error) {
        setAiError(data.error || 'Failed to generate prompts')
        setGeneratingPrompts(false)
        return
      }

      // Parse the JSON array from the response
      try {
        const prompts = JSON.parse(data.result)
        if (Array.isArray(prompts)) {
          setAiGeneratedPrompts(prompts)
        }
      } catch {
        // If JSON parsing fails, try to extract prompts from text
        const lines = data.result.split('\n').filter((line: string) => line.trim())
        setAiGeneratedPrompts(lines.slice(0, 5))
      }
    } catch (error) {
      setAiError('Cannot connect to AI. Make sure Ollama is running.')
    }

    setGeneratingPrompts(false)
  }

  const handleSelectAiPrompt = (promptText: string) => {
    onSelectPrompt(null, promptText)
  }

  return (
    <div className="space-y-6">
      {/* Mode Selection */}
      <div className="flex flex-wrap gap-3">
        <button
          onClick={() => setMode('random')}
          className={`btn ${mode === 'random' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Random Prompt
        </button>
        <button
          onClick={() => setMode('category')}
          className={`btn ${mode === 'category' ? 'btn-primary' : 'btn-secondary'}`}
        >
          By Category
        </button>
        <button
          onClick={() => setMode('browse')}
          className={`btn ${mode === 'browse' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Browse All
        </button>
        <button
          onClick={() => setMode('custom')}
          className={`btn ${mode === 'custom' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Write My Own
        </button>
        <button
          onClick={() => setMode('ai')}
          className={`btn ${mode === 'ai' ? 'btn-primary' : 'btn-secondary'}`}
        >
          AI Ideas
        </button>
      </div>

      {/* Random Mode */}
      {mode === 'random' && (
        <div className="space-y-4">
          <button
            onClick={() => getRandomPrompt()}
            disabled={loading}
            className="btn btn-primary w-full py-4 text-xl"
          >
            {loading ? 'Finding a prompt...' : 'Give Me Any Prompt'}
          </button>
        </div>
      )}

      {/* Category Mode */}
      {mode === 'category' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => {
                  setSelectedCategory(cat)
                  getRandomPrompt(cat)
                }}
                className={`category-pill cursor-pointer hover:bg-[var(--cream-300)] transition-colors ${
                  selectedCategory === cat ? 'bg-[var(--gold)] text-[var(--navy-900)]' : ''
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Browse Mode */}
      {mode === 'browse' && (
        <div className="space-y-4">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="w-full px-4 py-3 text-lg border-2 border-[var(--cream-300)] rounded-lg
                     bg-[var(--cream-50)] text-[var(--navy-900)]"
          >
            <option value="">Select a category...</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          {loading ? (
            <p className="text-center text-[var(--navy-600)]">Loading prompts...</p>
          ) : (
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {prompts.map((prompt) => (
                <button
                  key={prompt.id}
                  onClick={() => handleSelectFromBrowse(prompt)}
                  className={`w-full text-left p-4 rounded-lg border-2 transition-colors ${
                    currentPrompt?.id === prompt.id
                      ? 'border-[var(--navy-800)] bg-[var(--cream-200)]'
                      : 'border-[var(--cream-300)] hover:border-[var(--navy-600)] bg-[var(--cream-50)]'
                  }`}
                >
                  {prompt.prompt_text}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Custom Mode */}
      {mode === 'custom' && (
        <div className="space-y-4">
          <div>
            <label className="block text-lg font-medium text-[var(--navy-800)] mb-2">
              Your Prompt or Topic
            </label>
            <textarea
              value={customPrompt}
              onChange={(e) => setCustomPrompt(e.target.value)}
              placeholder="What do you want to write about?"
              rows={3}
              className="w-full px-4 py-3 text-lg border-2 border-[var(--cream-300)] rounded-lg
                       bg-[var(--cream-50)] text-[var(--navy-900)] resize-none"
            />
          </div>
          <div>
            <label className="block text-lg font-medium text-[var(--navy-800)] mb-2">
              Link (optional)
            </label>
            <input
              type="url"
              value={customLink}
              onChange={(e) => setCustomLink(e.target.value)}
              placeholder="Paste a link to a photo, article, or video..."
              className="w-full px-4 py-3 text-lg border-2 border-[var(--cream-300)] rounded-lg
                       bg-[var(--cream-50)] text-[var(--navy-900)]"
            />
            {customLink && customLink.match(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i) && (
              <div className="mt-3 p-4 bg-[var(--cream-200)] rounded-lg">
                <img
                  src={customLink}
                  alt="Linked image preview"
                  className="max-w-full max-h-48 rounded-lg"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none'
                  }}
                />
              </div>
            )}
          </div>
          <button
            onClick={handleUseCustomPrompt}
            disabled={!customPrompt.trim()}
            className="btn btn-primary disabled:opacity-50"
          >
            Start Writing
          </button>
        </div>
      )}

      {/* AI Mode */}
      {mode === 'ai' && (
        <div className="space-y-6">
          {/* Generate from Topic */}
          <div className="space-y-3">
            <h3 className="text-lg font-semibold text-[var(--navy-800)]">
              Generate Prompts About a Topic
            </h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g., childhood summers, my first job, raising kids..."
                className="flex-1 px-4 py-3 text-lg border-2 border-[var(--cream-300)] rounded-lg
                         bg-[var(--cream-50)] text-[var(--navy-900)]"
                onKeyDown={(e) => e.key === 'Enter' && generatePromptsFromTopic()}
              />
              <button
                onClick={generatePromptsFromTopic}
                disabled={generatingPrompts || !aiTopic.trim()}
                className="btn btn-primary disabled:opacity-50"
              >
                {generatingPrompts ? 'Thinking...' : 'Generate'}
              </button>
            </div>
          </div>

          {/* Generate from Writing */}
          {userId && (
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[var(--navy-800)]">
                Based on What You've Written
              </h3>
              <p className="text-[var(--navy-600)]">
                Let AI suggest prompts based on people, places, and stories from your existing entries.
              </p>
              <button
                onClick={generatePromptsFromWriting}
                disabled={generatingPrompts}
                className="btn btn-secondary disabled:opacity-50"
              >
                {generatingPrompts ? 'Reading your entries...' : 'Suggest Prompts From My Writing'}
              </button>
            </div>
          )}

          {/* AI Error */}
          {aiError && (
            <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-800">
              <p>{aiError}</p>
              <button onClick={() => setAiError(null)} className="text-sm underline mt-2">
                Dismiss
              </button>
            </div>
          )}

          {/* AI Generated Prompts */}
          {aiGeneratedPrompts.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-[var(--navy-800)]">
                Choose a Prompt
              </h3>
              <div className="space-y-2">
                {aiGeneratedPrompts.map((promptText, index) => (
                  <button
                    key={index}
                    onClick={() => handleSelectAiPrompt(promptText)}
                    className="w-full text-left p-4 rounded-lg border-2 border-[var(--cream-300)]
                             hover:border-[var(--navy-600)] bg-[var(--cream-50)] transition-colors"
                  >
                    {promptText}
                  </button>
                ))}
              </div>
              <button
                onClick={() => aiTopic ? generatePromptsFromTopic() : generatePromptsFromWriting()}
                disabled={generatingPrompts}
                className="btn btn-ghost"
              >
                Generate More Ideas
              </button>
            </div>
          )}
        </div>
      )}

      {/* Current Prompt Display */}
      {currentPrompt && mode !== 'custom' && mode !== 'ai' && (
        <div className="space-y-4">
          <div className="prompt-card">
            <div className="category-pill mb-3 bg-[var(--cream-200)] text-[var(--navy-800)]">
              {currentPrompt.category}
            </div>
            <p>{currentPrompt.prompt_text}</p>
          </div>

          <div className="flex gap-3">
            {onMakeEasier && (
              <button
                onClick={handleMakeEasier}
                disabled={makingEasier}
                className="btn btn-secondary"
              >
                {makingEasier ? 'Simplifying...' : 'Make This Easier'}
              </button>
            )}
            <button
              onClick={() => {
                if (mode === 'category' && selectedCategory) {
                  getRandomPrompt(selectedCategory)
                } else {
                  getRandomPrompt()
                }
              }}
              className="btn btn-ghost"
            >
              Try Another
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
