'use client'

import { useState, useEffect, useRef, useCallback } from 'react'
import { createClient } from '@/lib/supabase/client'

interface Tag {
  id: string
  name: string
  user_id: string | null
  created_at: string
}

interface Prompt {
  id: string
  category: string
  prompt_text: string
  created_at: string
}

interface Entry {
  id: string
  user_id: string
  prompt_id: string | null
  custom_prompt: string | null
  title: string | null
  link_url: string | null
  content: string
  summary: string | null
  shared_with_family: boolean
  created_at: string
  updated_at: string
}

interface EntryEditorProps {
  entry?: Entry & { prompt?: Prompt | null; tags?: Tag[] }
  prompt?: Prompt | null
  customPrompt?: string
  initialLink?: string
  userId: string
  onSaved?: (entry: Entry) => void
}

type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error'

export default function EntryEditor({
  entry,
  prompt,
  customPrompt,
  initialLink,
  userId,
  onSaved,
}: EntryEditorProps) {
  const [content, setContent] = useState(entry?.content || '')
  const [title, setTitle] = useState(entry?.title || '')
  const [linkUrl, setLinkUrl] = useState(entry?.link_url || initialLink || '')
  const [summary, setSummary] = useState(entry?.summary || '')
  const [entryId, setEntryId] = useState(entry?.id || null)
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved')
  const [tags, setTags] = useState<Tag[]>(entry?.tags || [])
  const [newTagName, setNewTagName] = useState('')
  const [availableTags, setAvailableTags] = useState<Tag[]>([])
  const [showTagDropdown, setShowTagDropdown] = useState(false)
  const [aiLoading, setAiLoading] = useState<string | null>(null)
  const [aiError, setAiError] = useState<string | null>(null)
  const [aiQuality, setAiQuality] = useState<'fast' | 'quality'>('fast')
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedVoice, setSelectedVoice] = useState<string>('')
  const [previousContent, setPreviousContent] = useState<string | null>(null)

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  const supabase = createClient()

  // Fetch available tags
  useEffect(() => {
    const fetchTags = async () => {
      const { data } = await supabase
        .from('tags')
        .select('*')
        .eq('user_id', userId)
        .order('name')
      setAvailableTags(data || [])
    }
    fetchTags()
  }, [userId])

  // Load available speech voices
  useEffect(() => {
    const loadVoices = () => {
      const voices = window.speechSynthesis.getVoices()
      // Filter for English voices, prioritize high-quality ones
      const englishVoices = voices.filter(v => v.lang.startsWith('en'))
      setAvailableVoices(englishVoices.length > 0 ? englishVoices : voices)

      // Try to select a nice default voice
      const preferredVoice = englishVoices.find(v =>
        v.name.includes('Samantha') || // macOS
        v.name.includes('Daniel') || // macOS
        v.name.includes('Karen') || // macOS
        v.name.includes('Google') ||
        v.name.includes('Natural') ||
        v.name.includes('Premium')
      ) || englishVoices[0]

      if (preferredVoice && !selectedVoice) {
        setSelectedVoice(preferredVoice.name)
      }
    }

    loadVoices()
    // Voices may load asynchronously
    window.speechSynthesis.onvoiceschanged = loadVoices

    return () => {
      window.speechSynthesis.onvoiceschanged = null
    }
  }, [])

  // Autosave logic
  const saveEntry = useCallback(async (contentToSave: string, titleToSave?: string, linkToSave?: string) => {
    if (!contentToSave.trim() && !titleToSave?.trim() && !entryId) return // Don't save empty new entries

    setSaveStatus('saving')

    try {
      if (entryId) {
        // Update existing entry
        const { error } = await supabase
          .from('entries')
          .update({
            content: contentToSave,
            title: titleToSave || null,
            link_url: linkToSave || null,
            updated_at: new Date().toISOString(),
          })
          .eq('id', entryId)

        if (error) throw error
      } else {
        // Create new entry
        const { data, error } = await supabase
          .from('entries')
          .insert({
            user_id: userId,
            prompt_id: prompt?.id || null,
            custom_prompt: customPrompt || null,
            title: titleToSave || null,
            link_url: linkToSave || null,
            content: contentToSave,
          })
          .select()
          .single()

        if (error) throw error
        if (data) {
          setEntryId(data.id)
          onSaved?.(data)
        }
      }

      setSaveStatus('saved')
    } catch (error) {
      console.error('Save error:', error)
      setSaveStatus('error')
    }
  }, [entryId, prompt, customPrompt, userId, supabase, onSaved])

  // Autosave every 10 seconds when content, title, or link changes
  useEffect(() => {
    const hasChanges = content !== entry?.content ||
                       title !== (entry?.title || '') ||
                       linkUrl !== (entry?.link_url || '')

    if (hasChanges) {
      setSaveStatus('unsaved')

      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }

      saveTimeoutRef.current = setTimeout(() => {
        saveEntry(content, title, linkUrl)
      }, 10000) // 10 seconds
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [content, title, linkUrl, entry?.content, entry?.title, entry?.link_url, saveEntry])

  // Save immediately on manual trigger
  const handleManualSave = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }
    saveEntry(content, title, linkUrl)
  }

  // Tag management
  const addTag = async (tag: Tag) => {
    if (!entryId) {
      await saveEntry(content)
    }

    const currentEntryId = entryId
    if (!currentEntryId) return

    // Check if tag already added
    if (tags.find((t) => t.id === tag.id)) return

    await supabase.from('entry_tags').insert({
      entry_id: currentEntryId,
      tag_id: tag.id,
    })

    setTags([...tags, tag])
    setShowTagDropdown(false)
  }

  const createAndAddTag = async () => {
    if (!newTagName.trim()) return

    // Create the tag
    const { data: newTag, error } = await supabase
      .from('tags')
      .insert({
        user_id: userId,
        name: newTagName.trim(),
      })
      .select()
      .single()

    if (error || !newTag) {
      console.error('Error creating tag:', error)
      return
    }

    setAvailableTags([...availableTags, newTag])
    await addTag(newTag)
    setNewTagName('')
  }

  const removeTag = async (tagId: string) => {
    if (!entryId) return

    await supabase
      .from('entry_tags')
      .delete()
      .eq('entry_id', entryId)
      .eq('tag_id', tagId)

    setTags(tags.filter((t) => t.id !== tagId))
  }

  // AI features
  const handleAiAction = async (action: 'summarize' | 'polish') => {
    if (!content.trim()) return

    setAiLoading(action)
    setAiError(null)

    try {
      const response = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, content, quality: aiQuality }),
      })

      const data = await response.json()

      if (!response.ok || data.error) {
        setAiError(data.error || 'Something went wrong with the AI request.')
        setAiLoading(null)
        return
      }

      if (action === 'summarize') {
        setSummary(data.result)
        // Save summary to database
        if (entryId) {
          await supabase
            .from('entries')
            .update({ summary: data.result })
            .eq('id', entryId)
        }
      } else if (action === 'polish') {
        // Save current content for undo
        setPreviousContent(content)
        setContent(data.result)
        setSaveStatus('unsaved')
      }
    } catch (error) {
      console.error('AI action error:', error)
      setAiError('Cannot connect to AI service. Make sure Ollama is running.')
    }

    setAiLoading(null)
  }

  // Text-to-speech
  const handleReadAloud = () => {
    if (!content.trim()) return

    if (isSpeaking) {
      window.speechSynthesis.cancel()
      setIsSpeaking(false)
      return
    }

    const utterance = new SpeechSynthesisUtterance(content)
    utterance.rate = 0.9 // Slightly slower for clarity

    // Use selected voice
    if (selectedVoice) {
      const voice = availableVoices.find(v => v.name === selectedVoice)
      if (voice) {
        utterance.voice = voice
      }
    }

    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)

    window.speechSynthesis.speak(utterance)
    setIsSpeaking(true)
  }

  // Undo AI changes
  const handleUndoAiChange = () => {
    if (previousContent !== null) {
      setContent(previousContent)
      setPreviousContent(null)
      setSaveStatus('unsaved')
    }
  }

  // Stop speech on unmount
  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel()
    }
  }, [])

  const displayPrompt = prompt?.prompt_text || customPrompt

  return (
    <div className="space-y-6">
      {/* Prompt Display */}
      {displayPrompt && (
        <div className="prompt-card">
          {prompt?.category && (
            <span className="category-pill mb-3 bg-[var(--cream-200)] text-[var(--navy-800)]">
              {prompt.category}
            </span>
          )}
          <p className="mt-2">{displayPrompt}</p>
        </div>
      )}

      {/* Save Status */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {saveStatus === 'saved' && (
            <span className="status-saved flex items-center gap-1">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Saved
            </span>
          )}
          {saveStatus === 'saving' && (
            <span className="status-saving flex items-center gap-1">
              <svg className="w-5 h-5 spinner" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
              </svg>
              Saving...
            </span>
          )}
          {saveStatus === 'unsaved' && (
            <span className="status-saving">Unsaved changes</span>
          )}
          {saveStatus === 'error' && (
            <span className="status-error">Save failed - click Save to retry</span>
          )}
        </div>

        <button onClick={handleManualSave} className="btn btn-secondary py-2 px-4">
          Save Now
        </button>
      </div>

      {/* Title */}
      <div>
        <label htmlFor="title" className="block text-lg font-medium text-[var(--navy-800)] mb-2">
          Title (optional)
        </label>
        <input
          id="title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Give this memory a title..."
          className="w-full px-4 py-3 text-xl border-2 border-[var(--cream-300)] rounded-lg
                   bg-[var(--cream-50)] text-[var(--navy-900)]
                   focus:border-[var(--navy-600)] focus:outline-none"
        />
      </div>

      {/* Link */}
      <div>
        <label htmlFor="link" className="block text-lg font-medium text-[var(--navy-800)] mb-2">
          Link (optional)
        </label>
        <input
          id="link"
          type="url"
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
          placeholder="Paste a link to a photo, article, or video..."
          className="w-full px-4 py-3 text-lg border-2 border-[var(--cream-300)] rounded-lg
                   bg-[var(--cream-50)] text-[var(--navy-900)]
                   focus:border-[var(--navy-600)] focus:outline-none"
        />
        {linkUrl && (
          <div className="mt-3 p-4 bg-[var(--cream-200)] rounded-lg">
            {linkUrl.match(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i) ? (
              <img
                src={linkUrl}
                alt="Linked image"
                className="max-w-full max-h-64 rounded-lg"
                onError={(e) => {
                  (e.target as HTMLImageElement).style.display = 'none'
                }}
              />
            ) : (
              <a
                href={linkUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-[var(--navy-800)] underline break-all"
              >
                {linkUrl}
              </a>
            )}
          </div>
        )}
      </div>

      {/* Writing Area */}
      <textarea
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="Start writing your story..."
        className="writing-area w-full"
        rows={15}
      />

      {/* Tags */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-[var(--navy-600)] font-medium">Tags:</span>
          {tags.map((tag) => (
            <span key={tag.id} className="tag">
              {tag.name}
              <button
                onClick={() => removeTag(tag.id)}
                className="hover:text-red-600 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </span>
          ))}

          <div className="relative">
            <button
              onClick={() => setShowTagDropdown(!showTagDropdown)}
              className="btn btn-ghost py-1 px-3 text-sm"
            >
              + Add Tag
            </button>

            {showTagDropdown && (
              <div className="absolute top-full left-0 mt-1 w-64 bg-[var(--cream-50)] border border-[var(--cream-300)] rounded-lg shadow-lg z-10 p-3">
                <div className="flex gap-2 mb-3">
                  <input
                    type="text"
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="New tag name"
                    className="flex-1 px-2 py-1 text-sm border border-[var(--cream-300)] rounded"
                    onKeyDown={(e) => e.key === 'Enter' && createAndAddTag()}
                  />
                  <button onClick={createAndAddTag} className="btn btn-primary py-1 px-2 text-sm">
                    Add
                  </button>
                </div>

                <div className="max-h-40 overflow-y-auto space-y-1">
                  {availableTags
                    .filter((t) => !tags.find((et) => et.id === t.id))
                    .map((tag) => (
                      <button
                        key={tag.id}
                        onClick={() => addTag(tag)}
                        className="w-full text-left px-2 py-1 hover:bg-[var(--cream-200)] rounded text-sm"
                      >
                        {tag.name}
                      </button>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Voice Selection */}
      {availableVoices.length > 0 && (
        <div className="flex items-center gap-3">
          <label htmlFor="voice-select" className="text-[var(--navy-600)] font-medium">
            Reading Voice:
          </label>
          <select
            id="voice-select"
            value={selectedVoice}
            onChange={(e) => setSelectedVoice(e.target.value)}
            className="px-3 py-2 border-2 border-[var(--cream-300)] rounded-lg
                     bg-[var(--cream-50)] text-[var(--navy-900)]
                     focus:border-[var(--navy-600)] focus:outline-none"
          >
            {availableVoices.map((voice) => (
              <option key={voice.name} value={voice.name}>
                {voice.name} {voice.lang !== 'en-US' ? `(${voice.lang})` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={handleReadAloud}
          className={`btn ${isSpeaking ? 'btn-primary' : 'btn-secondary'}`}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
          </svg>
          {isSpeaking ? 'Stop Reading' : 'Read Aloud'}
        </button>

        <button
          onClick={() => handleAiAction('summarize')}
          disabled={aiLoading !== null || !content.trim()}
          className="btn btn-secondary disabled:opacity-50"
        >
          {aiLoading === 'summarize' ? 'Summarizing...' : 'Summarize What I Wrote'}
        </button>

        <button
          onClick={() => handleAiAction('polish')}
          disabled={aiLoading !== null || !content.trim()}
          className="btn btn-secondary disabled:opacity-50"
        >
          {aiLoading === 'polish' ? 'Polishing...' : 'Polish But Keep My Voice'}
        </button>

        {/* Undo AI Change Button */}
        {previousContent !== null && (
          <button
            onClick={handleUndoAiChange}
            className="btn btn-ghost text-[var(--navy-600)]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
            Undo Polish
          </button>
        )}

        {/* AI Quality Toggle */}
        <div className="flex items-center gap-2 ml-auto">
          <span className="text-sm text-[var(--navy-600)]">AI Mode:</span>
          <button
            onClick={() => setAiQuality(aiQuality === 'fast' ? 'quality' : 'fast')}
            className={`relative inline-flex h-8 w-28 items-center rounded-full transition-colors ${
              aiQuality === 'quality' ? 'bg-[var(--navy-800)]' : 'bg-[var(--cream-300)]'
            }`}
          >
            <span
              className={`inline-block h-6 w-12 transform rounded-full bg-white shadow transition-transform ${
                aiQuality === 'quality' ? 'translate-x-14' : 'translate-x-1'
              }`}
            />
            <span
              className={`absolute left-2 text-xs font-medium ${
                aiQuality === 'fast' ? 'text-[var(--navy-800)]' : 'text-[var(--cream-200)]'
              }`}
            >
              Fast
            </span>
            <span
              className={`absolute right-2 text-xs font-medium ${
                aiQuality === 'quality' ? 'text-white' : 'text-[var(--navy-600)]'
              }`}
            >
              Quality
            </span>
          </button>
        </div>
      </div>

      {/* AI Error Display */}
      {aiError && (
        <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-red-800">
          <p className="font-medium">AI Feature Unavailable</p>
          <p className="text-sm mt-1">{aiError}</p>
          <button
            onClick={() => setAiError(null)}
            className="text-sm underline mt-2"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Display */}
      {summary && (
        <div className="card bg-[var(--cream-200)]">
          <h3 className="font-semibold text-[var(--navy-800)] mb-2">Summary</h3>
          <p className="text-[var(--navy-700)]">{summary}</p>
        </div>
      )}
    </div>
  )
}
