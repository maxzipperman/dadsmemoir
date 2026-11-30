import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import type { ArticleListItem } from '../../shared/types'
import { apiGet } from '../api'
import { Page } from '../ui/Page'
import { shortDate } from '../ui/dates'

type ListResponse = { items: ArticleListItem[]; hasMore: boolean; themes: { id: string; name: string; count: number }[] }

export function Articles() {
  const [params, setParams] = useSearchParams()
  const theme = params.get('theme') ?? ''
  const q = params.get('q') ?? ''
  const [query, setQuery] = useState(q)
  const [items, setItems] = useState<ArticleListItem[]>([])
  const [themes, setThemes] = useState<ListResponse['themes']>([])
  const [page, setPage] = useState(1)
  const [hasMore, setHasMore] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const qs = new URLSearchParams({ page: String(page) })
    if (theme) qs.set('theme', theme)
    if (q) qs.set('q', q)
    apiGet<ListResponse>(`/api/articles?${qs}`).then((d) => {
      setItems((prev) => (page === 1 ? d.items : [...prev, ...d.items]))
      setThemes(d.themes)
      setHasMore(d.hasMore)
      setLoaded(true)
    }, () => setLoaded(true))
  }, [theme, q, page])

  const setFilter = (next: Record<string, string>) => {
    setPage(1)
    const p = new URLSearchParams(params)
    for (const [k, v] of Object.entries(next)) v ? p.set(k, v) : p.delete(k)
    setParams(p)
  }

  return (
    <Page title="My saved articles">
      <form className="flex flex-col gap-3 sm:flex-row" onSubmit={(e) => { e.preventDefault(); setFilter({ q: query.trim() }) }}>
        <label className="sr-only" htmlFor="search">Find</label>
        <input id="search" className="text-line" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a word…" />
        <button type="submit" className="secondary-button">Find</button>
      </form>
      {q && <button type="button" className="link-button" onClick={() => { setQuery(''); setFilter({ q: '' }) }}>Show all again</button>}

      {themes.length > 0 && (
        <div className="flex flex-wrap gap-3" aria-label="Topics">
          <button type="button" className={theme ? 'chip' : 'chip active'} onClick={() => setFilter({ theme: '' })}>All</button>
          {themes.map((t) => (
            <button key={t.id} type="button" className={theme === t.id ? 'chip active' : 'chip'} onClick={() => setFilter({ theme: t.id })}>
              {t.name} ({t.count})
            </button>
          ))}
        </div>
      )}

      {loaded && items.length === 0 && (
        <p className="text-xl">
          {q || theme ? 'Nothing matches that.' : "Nothing saved yet. When you're reading something online, click Save to My Book."}
        </p>
      )}

      <ul className="space-y-4">
        {items.map((a) => (
          <li key={a.id}>
            <Link to={`/articles/${a.id}`} className="card no-underline hover:border-navy">
              <span className="block text-2xl text-navy">{a.title}</span>
              <span className="block text-lg text-muted">{[a.siteName, shortDate(a.createdAt)].filter(Boolean).join(' · ')}</span>
              {a.firstReaction && <span className="mt-2 block italic">“{a.firstReaction.split('\n')[0].slice(0, 160)}”</span>}
            </Link>
          </li>
        ))}
      </ul>
      {hasMore && <button type="button" className="secondary-button w-full" onClick={() => setPage((p) => p + 1)}>Show more</button>}
    </Page>
  )
}
