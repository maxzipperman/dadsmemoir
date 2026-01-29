'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import Link from 'next/link'
import { exportToDocx, exportAllToDocx, copyToClipboard } from '@/lib/export'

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

type EntryWithRelations = Entry & {
  prompt?: Prompt | null
  tags?: Tag[]
}

interface EntryListProps {
  userId: string
}

export default function EntryList({ userId }: EntryListProps) {
  const [entries, setEntries] = useState<EntryWithRelations[]>([])
  const [searchQuery, setSearchQuery] = useState('')
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState<string | null>(null)

  const supabase = createClient()

  useEffect(() => {
    fetchEntries()
  }, [userId])

  const fetchEntries = async () => {
    setLoading(true)

    const { data: entriesData } = await supabase
      .from('entries')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })

    if (entriesData) {
      // Fetch prompts and tags for each entry
      const entriesWithRelations = await Promise.all(
        entriesData.map(async (entry) => {
          let prompt = null
          if (entry.prompt_id) {
            const { data } = await supabase
              .from('prompts')
              .select('*')
              .eq('id', entry.prompt_id)
              .single()
            prompt = data
          }

          const { data: entryTags } = await supabase
            .from('entry_tags')
            .select('tag_id')
            .eq('entry_id', entry.id)

          let tags: Tag[] = []
          if (entryTags && entryTags.length > 0) {
            const { data: tagsData } = await supabase
              .from('tags')
              .select('*')
              .in('id', entryTags.map((et) => et.tag_id))
            tags = tagsData || []
          }

          return { ...entry, prompt, tags }
        })
      )

      setEntries(entriesWithRelations)
    }

    setLoading(false)
  }

  const handleSearch = async () => {
    if (!searchQuery.trim()) {
      fetchEntries()
      return
    }

    setLoading(true)

    const { data } = await supabase.rpc('search_entries', {
      search_query: searchQuery,
      user_uuid: userId,
    })

    if (data) {
      // Fetch relations for search results
      const entriesWithRelations = await Promise.all(
        data.map(async (entry: Entry) => {
          let prompt = null
          if (entry.prompt_id) {
            const { data: promptData } = await supabase
              .from('prompts')
              .select('*')
              .eq('id', entry.prompt_id)
              .single()
            prompt = promptData
          }

          const { data: entryTags } = await supabase
            .from('entry_tags')
            .select('tag_id')
            .eq('entry_id', entry.id)

          let tags: Tag[] = []
          if (entryTags && entryTags.length > 0) {
            const { data: tagsData } = await supabase
              .from('tags')
              .select('*')
              .in('id', entryTags.map((et) => et.tag_id))
            tags = tagsData || []
          }

          return { ...entry, prompt, tags }
        })
      )

      setEntries(entriesWithRelations)
    }

    setLoading(false)
  }

  const handleExportSingle = async (entry: EntryWithRelations) => {
    setExporting(entry.id)
    await exportToDocx(entry)
    setExporting(null)
  }

  const handleExportAll = async () => {
    setExporting('all')
    await exportAllToDocx(entries)
    setExporting(null)
  }

  const handleCopy = async (entry: EntryWithRelations) => {
    await copyToClipboard(entry)
  }

  const getPromptDisplay = (entry: EntryWithRelations) => {
    if (entry.custom_prompt) return entry.custom_prompt
    if (entry.prompt) return entry.prompt.prompt_text
    return 'No prompt'
  }

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  }

  const truncateContent = (content: string, maxLength: number = 200) => {
    if (content.length <= maxLength) return content
    return content.substring(0, maxLength) + '...'
  }

  return (
    <div className="space-y-6">
      {/* Search and Export */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="flex-1 flex gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search your entries..."
            className="flex-1 px-4 py-3 text-lg border-2 border-[var(--cream-300)] rounded-lg
                     bg-[var(--cream-50)] text-[var(--navy-900)]"
          />
          <button onClick={handleSearch} className="btn btn-primary">
            Search
          </button>
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery('')
                fetchEntries()
              }}
              className="btn btn-ghost"
            >
              Clear
            </button>
          )}
        </div>

        <button
          onClick={handleExportAll}
          disabled={exporting !== null || entries.length === 0}
          className="btn btn-secondary disabled:opacity-50"
        >
          {exporting === 'all' ? 'Exporting...' : 'Export All as .docx'}
        </button>
      </div>

      {/* Entry Count */}
      <p className="text-[var(--navy-600)]">
        {searchQuery
          ? `Found ${entries.length} matching ${entries.length === 1 ? 'entry' : 'entries'}`
          : `${entries.length} ${entries.length === 1 ? 'entry' : 'entries'} total`}
      </p>

      {/* Loading State */}
      {loading && (
        <div className="text-center py-12">
          <div className="inline-block w-8 h-8 border-4 border-[var(--navy-600)] border-t-transparent rounded-full spinner" />
          <p className="mt-4 text-[var(--navy-600)]">Loading entries...</p>
        </div>
      )}

      {/* Empty State */}
      {!loading && entries.length === 0 && (
        <div className="text-center py-12">
          <p className="text-xl text-[var(--navy-600)] mb-4">
            {searchQuery
              ? 'No entries found matching your search.'
              : "You haven't written any entries yet."}
          </p>
          {!searchQuery && (
            <Link href="/write" className="btn btn-primary">
              Write Your First Entry
            </Link>
          )}
        </div>
      )}

      {/* Entry Cards */}
      {!loading && entries.length > 0 && (
        <div className="space-y-4">
          {entries.map((entry) => (
            <div key={entry.id} className="card">
              <div className="flex justify-between items-start gap-4 mb-3">
                <div className="flex-1">
                  <p className="text-sm text-[var(--navy-600)] mb-1">
                    {formatDate(entry.updated_at)}
                    {entry.prompt?.category && (
                      <span className="ml-2 category-pill text-xs">
                        {entry.prompt.category}
                      </span>
                    )}
                  </p>
                  {entry.title ? (
                    <h3 className="text-xl font-semibold text-[var(--navy-900)] mb-1">
                      {entry.title}
                    </h3>
                  ) : (
                    <p className="font-medium text-[var(--navy-800)] italic">
                      "{truncateContent(getPromptDisplay(entry), 100)}"
                    </p>
                  )}
                </div>
              </div>

              {/* Link preview */}
              {entry.link_url && (
                <div className="mb-3">
                  {entry.link_url.match(/\.(jpg|jpeg|png|gif|webp)(\?.*)?$/i) ? (
                    <img
                      src={entry.link_url}
                      alt="Linked image"
                      className="max-w-full max-h-48 rounded-lg"
                      onError={(e) => {
                        (e.target as HTMLImageElement).style.display = 'none'
                      }}
                    />
                  ) : (
                    <a
                      href={entry.link_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-[var(--navy-600)] underline break-all"
                    >
                      {entry.link_url.length > 60
                        ? entry.link_url.substring(0, 60) + '...'
                        : entry.link_url}
                    </a>
                  )}
                </div>
              )}

              <p className="text-[var(--navy-700)] mb-4">
                {truncateContent(entry.content)}
              </p>

              {/* Tags */}
              {entry.tags && entry.tags.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-4">
                  {entry.tags.map((tag) => (
                    <span key={tag.id} className="tag text-xs">
                      {tag.name}
                    </span>
                  ))}
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap gap-2">
                <Link
                  href={`/entry/${entry.id}`}
                  className="btn btn-primary py-2 px-4"
                >
                  Edit
                </Link>
                <button
                  onClick={() => handleCopy(entry)}
                  className="btn btn-ghost py-2 px-4"
                >
                  Copy
                </button>
                <button
                  onClick={() => handleExportSingle(entry)}
                  disabled={exporting === entry.id}
                  className="btn btn-ghost py-2 px-4 disabled:opacity-50"
                >
                  {exporting === entry.id ? 'Exporting...' : 'Export .docx'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
