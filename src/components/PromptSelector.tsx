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
}

export default function PromptSelector({ onSelectPrompt, onMakeEasier }: PromptSelectorProps) {
  const [mode, setMode] = useState<'random' | 'category' | 'browse' | 'custom'>('random')
  const [selectedCategory, setSelectedCategory] = useState<string>('')
  const [prompts, setPrompts] = useState<Prompt[]>([])
  const [currentPrompt, setCurrentPrompt] = useState<Prompt | null>(null)
  const [customPrompt, setCustomPrompt] = useState('')
  const [customLink, setCustomLink] = useState('')
  const [loading, setLoading] = useState(false)
  const [makingEasier, setMakingEasier] = useState(false)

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

      {/* Current Prompt Display */}
      {currentPrompt && mode !== 'custom' && (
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
