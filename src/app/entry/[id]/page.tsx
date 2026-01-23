import { createClient } from '@/lib/supabase/server'
import { redirect, notFound } from 'next/navigation'
import Header from '@/components/Header'
import EntryEditorWrapper from './EntryEditorWrapper'

interface EntryPageProps {
  params: Promise<{ id: string }>
}

export default async function EntryPage({ params }: EntryPageProps) {
  const { id } = await params
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Fetch the entry
  const { data: entry, error } = await supabase
    .from('entries')
    .select('*')
    .eq('id', id)
    .eq('user_id', user.id)
    .single()

  if (error || !entry) {
    notFound()
  }

  // Fetch the prompt if exists
  let prompt = null
  if (entry.prompt_id) {
    const { data: promptData } = await supabase
      .from('prompts')
      .select('*')
      .eq('id', entry.prompt_id)
      .single()
    prompt = promptData
  }

  // Fetch tags
  const { data: entryTags } = await supabase
    .from('entry_tags')
    .select('tag_id')
    .eq('entry_id', entry.id)

  let tags: { id: string; name: string; user_id: string | null; created_at: string }[] = []
  if (entryTags && entryTags.length > 0) {
    const tagIds = entryTags.map((et: { tag_id: string }) => et.tag_id)
    const { data: tagsData } = await supabase
      .from('tags')
      .select('*')
      .in('id', tagIds)
    tags = tagsData || []
  }

  const entryWithRelations = {
    ...entry,
    prompt,
    tags,
  }

  return (
    <div className="min-h-screen">
      <Header />

      <main className="max-w-4xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[var(--navy-900)] mb-2">
            Edit Entry
          </h1>
          <p className="text-xl text-[var(--navy-600)]">
            Continue your story or make changes.
          </p>
        </div>

        <EntryEditorWrapper entry={entryWithRelations} userId={user.id} />
      </main>
    </div>
  )
}
