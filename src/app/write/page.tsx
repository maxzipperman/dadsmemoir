'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import Header from '@/components/Header'
import PromptSelector from '@/components/PromptSelector'
import EntryEditor from '@/components/EntryEditor'
import type { Prompt, Entry } from '@/types/database'

export default function WritePage() {
  const [userId, setUserId] = useState<string | null>(null)
  const [selectedPrompt, setSelectedPrompt] = useState<Prompt | null>(null)
  const [customPrompt, setCustomPrompt] = useState<string>('')
  const [initialLink, setInitialLink] = useState<string>('')
  const [hasStartedWriting, setHasStartedWriting] = useState(false)
  const [loading, setLoading] = useState(true)

  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        setUserId(user.id)
      } else {
        router.push('/login')
      }
      setLoading(false)
    }
    getUser()
  }, [router, supabase.auth])

  const handleSelectPrompt = (prompt: Prompt | null, custom?: string, link?: string) => {
    setSelectedPrompt(prompt)
    setCustomPrompt(custom || '')
    setInitialLink(link || '')
    setHasStartedWriting(true)
  }

  const handleMakeEasier = async (promptText: string): Promise<string> => {
    const response = await fetch('/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'simplify', content: promptText }),
    })

    const data = await response.json()
    return data.result || promptText
  }

  const handleEntrySaved = (entry: Entry) => {
    // Optionally navigate to the entry page after first save
    // router.push(`/entry/${entry.id}`)
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <div className="inline-block w-8 h-8 border-4 border-[var(--navy-600)] border-t-transparent rounded-full spinner" />
          <p className="mt-4 text-[var(--navy-600)]">Loading...</p>
        </div>
      </div>
    )
  }

  if (!userId) {
    return null
  }

  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[var(--navy-900)] mb-2">
            Write a New Entry
          </h1>
          <p className="text-xl text-[var(--navy-600)]">
            {hasStartedWriting
              ? 'Take your time. Your words are being saved automatically.'
              : 'Choose a prompt to get started, or write your own.'}
          </p>
        </div>

        {!hasStartedWriting ? (
          <div className="card">
            <h2 className="text-2xl font-semibold text-[var(--navy-900)] mb-6">
              Choose Your Prompt
            </h2>
            <PromptSelector
              onSelectPrompt={handleSelectPrompt}
              onMakeEasier={handleMakeEasier}
              userId={userId}
            />
          </div>
        ) : (
          <div className="space-y-6">
            <button
              onClick={() => setHasStartedWriting(false)}
              className="btn btn-ghost"
            >
              ← Choose Different Prompt
            </button>

            <EntryEditor
              prompt={selectedPrompt}
              customPrompt={customPrompt}
              initialLink={initialLink}
              userId={userId}
              onSaved={handleEntrySaved}
            />
          </div>
        )}
      </main>
    </div>
  )
}
