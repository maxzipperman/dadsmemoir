import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import type { RemovedItem } from '../../shared/types'
import { apiGet, apiPost } from '../api'
import { downloadDocx, wholeBookBlocks } from '../export'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Page } from '../ui/Page'
import { shortDate } from '../ui/dates'

const KIND_LABEL: Record<RemovedItem['kind'], string> = { article: 'Article', comment: 'Thought', story: 'Story', chapter: 'Chapter' }

async function downloadEverything() {
  const data = await apiGet<Record<string, any[]>>('/api/export')
  const stamp = new Date().toISOString().slice(0, 10)
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `my-book-backup-${stamp}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 5000)

  const live = (rows: any[] = []) => rows.filter((r) => !r.deleted_at)
  const themesById = new Map((data.themes ?? []).map((t: any) => [t.id, t.name]))
  const latest = new Map<string, any>()
  for (const s of data.syntheses ?? []) if (!latest.has(s.theme_id) || latest.get(s.theme_id).version < s.version) latest.set(s.theme_id, s)
  await downloadDocx(wholeBookBlocks({
    chapters: live(data.chapters).sort((x, y) => x.position - y.position).map((c) => ({ title: c.title, draftText: c.draft_text })),
    stories: live(data.stories).filter((s) => s.status === 'final').map((s) => ({ title: s.title, text: s.text })),
    syntheses: [...latest.values()].filter((s) => themesById.has(s.theme_id)).map((s) => ({
      themeName: themesById.get(s.theme_id), paragraphs: JSON.parse(s.body_json).paragraphs.map((p: any) => p.text),
    })),
  }), `my-book-${stamp}`)
}

export function Settings() {
  const [removed, setRemoved] = useState<RemovedItem[] | null>(null)
  const [usage, setUsage] = useState<{ spentUsd: number; budgetUsd: number } | null>(null)
  const [downloading, setDownloading] = useState(false)
  const [confirmOut, setConfirmOut] = useState(false)

  useEffect(() => {
    apiGet<{ items: RemovedItem[] }>('/api/removed').then((d) => setRemoved(d.items), () => setRemoved([]))
    apiGet<{ spentUsd: number; budgetUsd: number }>('/api/usage').then(setUsage, () => {})
  }, [])

  async function restore(item: RemovedItem) {
    await apiPost('/api/restore', { kind: item.kind, id: item.id })
    setRemoved((r) => r?.filter((x) => !(x.kind === item.kind && x.id === item.id)) ?? null)
  }

  return (
    <Page title="Settings">
      <section className="card space-y-4">
        <h2 className="text-2xl text-navy">Keep a copy</h2>
        <p>Downloads everything you have written as a Word file, plus a backup file of everything in the book.</p>
        <button type="button" className="big-button" disabled={downloading} onClick={async () => {
          setDownloading(true)
          try { await downloadEverything() } finally { setDownloading(false) }
        }}>{downloading ? 'Preparing…' : 'Download everything'}</button>
      </section>

      <section className="card space-y-4">
        <h2 className="text-2xl text-navy">Recently removed</h2>
        {removed && removed.length === 0 && <p>Nothing has been removed.</p>}
        <ul className="space-y-3">
          {removed?.map((r) => (
            <li key={`${r.kind}:${r.id}`} className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xl">{KIND_LABEL[r.kind]}: {r.title} <span className="text-muted">(removed {shortDate(r.deletedAt)})</span></span>
              <button type="button" className="secondary-button" onClick={() => restore(r)}>Bring it back</button>
            </li>
          ))}
        </ul>
      </section>

      {usage && (
        <p className="text-xl">Writing helper this month: ${Math.round(usage.spentUsd)} of ${Math.round(usage.budgetUsd)} used</p>
      )}

      <p className="text-xl"><Link to="/save" className="underline">Set up the Save button again</Link></p>

      <button type="button" className="link-button text-muted" onClick={() => setConfirmOut(true)}>Sign out of this computer</button>
      <ConfirmDialog
        open={confirmOut}
        message="Sign out? You'll need a new code from your email to open your book again."
        yes="Yes, sign out"
        no="No, stay signed in"
        onCancel={() => setConfirmOut(false)}
        onConfirm={async () => { await apiPost('/api/auth/sign-out'); window.location.href = '/' }}
      />
    </Page>
  )
}
