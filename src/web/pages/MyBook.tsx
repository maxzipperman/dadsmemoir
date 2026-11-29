import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { Chapter, ThemeWithCounts } from '../../shared/types'
import { apiGet, apiPost } from '../api'
import { Page } from '../ui/Page'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function MyBook() {
  const [themes, setThemes] = useState<ThemeWithCounts[] | null>(null)
  const [chapters, setChapters] = useState<Chapter[] | null>(null)
  const [newTitle, setNewTitle] = useState('')

  useEffect(() => {
    apiGet<{ themes: ThemeWithCounts[] }>('/api/themes').then((d) => setThemes(d.themes), () => setThemes([]))
    apiGet<{ items: Chapter[] }>('/api/chapters').then((d) => setChapters(d.items), () => setChapters([]))
  }, [])

  async function addChapter() {
    if (!newTitle.trim()) return
    const { chapter } = await apiPost<{ chapter: Chapter }>('/api/chapters', { title: newTitle.trim() })
    setChapters((c) => [...(c ?? []), chapter])
    setNewTitle('')
  }

  return (
    <Page title="My book">
      <section className="space-y-4">
        <h2 className="text-3xl text-navy">What I think about…</h2>
        <p>These topics come from the articles you saved and the stories you told. You can rename them.</p>
        {themes && themes.length === 0 && <p className="text-xl">Topics will appear here after you save a few articles or finish a story.</p>}
        <ul className="space-y-3">
          {themes?.map((t) => (
            <li key={t.id}>
              <Link to={`/book/themes/${t.id}`} className="card no-underline">
                <span className="block text-2xl text-navy">{t.name}</span>
                <span className="block text-lg text-muted">
                  {[t.articleCount ? plural(t.articleCount, 'article', 'articles') : '', t.storyCount ? plural(t.storyCount, 'story', 'stories') : ''].filter(Boolean).join(' and ')}
                  {t.hasSynthesis ? ' · written up' : ''}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="space-y-4">
        <h2 className="text-3xl text-navy">My chapters</h2>
        {chapters && chapters.length === 0 && <p>No chapters yet. Give your first chapter a name below.</p>}
        <ol className="list-decimal space-y-3 pl-8">
          {chapters?.map((ch) => (
            <li key={ch.id}><Link to={`/chapters/${ch.id}`} className="text-2xl underline">{ch.title}</Link></li>
          ))}
        </ol>
        <div className="card space-y-3">
          <label className="block"><span className="block text-xl">Name for a new chapter</span>
            <input className="text-line mt-2" value={newTitle} onChange={(e) => setNewTitle(e.target.value)} /></label>
          <button type="button" className="secondary-button" disabled={!newTitle.trim()} onClick={addChapter}>Start this chapter</button>
        </div>
      </section>

      <section className="flex flex-wrap gap-6 text-xl">
        <Link to="/stories" className="underline">All my stories</Link>
        <Link to="/articles" className="underline">All my saved articles</Link>
      </section>
    </Page>
  )
}
