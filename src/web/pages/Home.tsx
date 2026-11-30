import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { RecentItem } from '../../shared/types'
import { apiGet } from '../api'
import { BigButton } from '../ui/BigButton'
import { Page } from '../ui/Page'

function greeting(d = new Date()) {
  const h = d.getHours()
  return h < 12 ? 'Good morning.' : h < 17 ? 'Good afternoon.' : 'Good evening.'
}

const recentHref = (r: RecentItem) =>
  r.kind === 'article' ? `/articles/${r.id}` : r.kind === 'story' ? `/stories/${r.id}` : r.kind === 'conversation' ? '/story' : `/chapters/${r.id}`

export function Home() {
  const [recent, setRecent] = useState<RecentItem[]>([])
  useEffect(() => {
    apiGet<{ items: RecentItem[] }>('/api/recent').then((d) => setRecent(d.items ?? []), () => setRecent([]))
  }, [])
  return (
    <Page home={false}>
      <h1 className="text-5xl text-navy">{greeting()}</h1>
      <div className="flex flex-col gap-5">
        <BigButton to="/save" testId="primary-action">Save an article</BigButton>
        <BigButton to="/story" testId="primary-action">Tell a story</BigButton>
        <BigButton to="/book" testId="primary-action">My book</BigButton>
      </div>
      {recent.length > 0 && (
        <section>
          <h2 className="mb-3 text-2xl">Pick up where you left off:</h2>
          <ul className="space-y-3">
            {recent.map((r) => (
              <li key={`${r.kind}:${r.id}`}>
                <Link to={recentHref(r)} className="text-xl underline">{r.title}</Link>
                <span className="text-muted"> — {r.note}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Page>
  )
}
