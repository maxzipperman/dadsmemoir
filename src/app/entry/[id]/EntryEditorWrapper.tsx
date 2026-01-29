'use client'

import EntryEditor from '@/components/EntryEditor'

interface EntryEditorWrapperProps {
  entry: {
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
    prompt?: {
      id: string
      category: string
      prompt_text: string
      created_at: string
    } | null
    tags?: {
      id: string
      name: string
      user_id: string | null
      created_at: string
    }[]
  }
  userId: string
}

export default function EntryEditorWrapper({ entry, userId }: EntryEditorWrapperProps) {
  return (
    <EntryEditor
      entry={entry}
      prompt={entry.prompt}
      customPrompt={entry.custom_prompt || undefined}
      userId={userId}
    />
  )
}
