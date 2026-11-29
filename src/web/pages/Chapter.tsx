import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Chapter, ChapterItem, Story, ThemeWithCounts } from '../../shared/types'
import { AiRestingError, RESTING_COPY, UNAVAILABLE_COPY, apiDelete, apiGet, apiPatch, apiPost, apiPut } from '../api'
import { chapterBlocks, downloadDocx } from '../export'
import { AutosaveBox } from '../ui/AutosaveBox'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Page } from '../ui/Page'
import { ReadAloud } from '../ui/ReadAloud'
import { shortDate } from '../ui/dates'

type Item = ChapterItem & { title: string }
type ChapterResponse = { chapter: Chapter; items: Item[]; versions: { id: string; text: string; createdAt: string }[] }

export function ChapterPage() {
  const { id } = useParams()
  const nav = useNavigate()
  const [data, setData] = useState<ChapterResponse | null>(null)
  const [missing, setMissing] = useState(false)
  const [stories, setStories] = useState<Story[]>([])
  const [themes, setThemes] = useState<ThemeWithCounts[]>([])
  const [items, setItems] = useState<Item[]>([])
  const [busy, setBusy] = useState(false)
  const [aiMsg, setAiMsg] = useState<string | null>(null)
  const [draftKey, setDraftKey] = useState(0)
  const [confirm, setConfirm] = useState(false)

  const load = () => apiGet<ChapterResponse>(`/api/chapters/${id}`).then((d) => { setData(d); setItems(d.items) }, () => setMissing(true))
  useEffect(() => {
    void load()
    apiGet<{ items: Story[] }>('/api/stories?status=final').then((d) => setStories(d.items), () => {})
    apiGet<{ themes: ThemeWithCounts[] }>('/api/themes').then((d) => setThemes(d.themes.filter((t) => t.hasSynthesis)), () => {})
  }, [id])

  async function saveItems(next: Item[]) {
    setItems(next)
    await apiPut(`/api/chapters/${id}/items`, { items: next.map(({ kind, id }) => ({ kind, id })) })
  }
  const has = (kind: ChapterItem['kind'], itemId: string) => items.some((i) => i.kind === kind && i.id === itemId)
  const toggle = (kind: ChapterItem['kind'], itemId: string, title: string) =>
    saveItems(has(kind, itemId) ? items.filter((i) => !(i.kind === kind && i.id === itemId)) : [...items, { kind, id: itemId, title }])
  const move = (i: number, d: -1 | 1) => {
    const j = i + d
    if (j < 0 || j >= items.length) return
    const next = [...items]
    ;[next[i], next[j]] = [next[j], next[i]]
    void saveItems(next)
  }

  async function writeDraft() {
    setBusy(true)
    setAiMsg(null)
    try {
      await apiPost(`/api/chapters/${id}/draft`)
      await load()
      setDraftKey((k) => k + 1)
    } catch (e) {
      setAiMsg(e instanceof AiRestingError ? RESTING_COPY : UNAVAILABLE_COPY)
    } finally {
      setBusy(false)
    }
  }

  if (missing) return <Page title="This chapter isn't here"><p><Link to="/book" className="underline">Back to My book</Link></p></Page>
  if (!data) return <Page><p className="text-xl">Opening…</p></Page>
  const { chapter } = data

  return (
    <Page>
      <AutosaveBox storageKey={`chapter-title:${chapter.id}`} initial={chapter.title} label="Chapter title" rows={1}
        className="text-box text-3xl text-navy" save={(title) => apiPatch(`/api/chapters/${chapter.id}`, { title }).then(() => {})} />

      <section className="card space-y-4">
        <h2 className="text-2xl text-navy">What goes in this chapter</h2>
        {items.length === 0 && <p>Nothing yet. Tick the stories and topics below.</p>}
        <ol className="space-y-3">
          {items.map((it, i) => (
            <li key={`${it.kind}:${it.id}`} className="flex flex-wrap items-center gap-3">
              <span className="text-xl">{i + 1}. {it.title}</span>
              <button type="button" className="secondary-button" disabled={i === 0} onClick={() => move(i, -1)}>Move up</button>
              <button type="button" className="secondary-button" disabled={i === items.length - 1} onClick={() => move(i, 1)}>Move down</button>
            </li>
          ))}
        </ol>
        <details>
          <summary className="cursor-pointer text-xl text-navy">Choose stories and topics</summary>
          <fieldset className="mt-4 space-y-2">
            <legend className="text-lg text-muted">Finished stories</legend>
            {stories.length === 0 && <p>No finished stories yet.</p>}
            {stories.map((s) => (
              <label key={s.id} className="flex min-h-[48px] items-center gap-3 text-xl">
                <input type="checkbox" className="h-7 w-7" checked={has('story', s.id)} onChange={() => toggle('story', s.id, s.title)} />
                {s.title || 'Untitled story'}
              </label>
            ))}
          </fieldset>
          <fieldset className="mt-4 space-y-2">
            <legend className="text-lg text-muted">What I think about…</legend>
            {themes.length === 0 && <p>No topics written up yet.</p>}
            {themes.map((t) => (
              <label key={t.id} className="flex min-h-[48px] items-center gap-3 text-xl">
                <input type="checkbox" className="h-7 w-7" checked={has('synthesis', t.id)} onChange={() => toggle('synthesis', t.id, `What I think about ${t.name}`)} />
                {t.name}
              </label>
            ))}
          </fieldset>
        </details>
      </section>

      <button type="button" className="big-button" disabled={busy || items.length === 0} onClick={writeDraft}>
        {busy ? 'Writing… this can take a minute or two' : 'Write a draft from these'}
      </button>
      {aiMsg && <p role="status" className="rounded-xl bg-white p-4 text-xl">{aiMsg}</p>}

      <AutosaveBox key={draftKey} storageKey={`chapter:${chapter.id}:${draftKey}`} initial={data.chapter.draftText}
        label="Draft — edit anything" rows={20} save={(draftText) => apiPatch(`/api/chapters/${chapter.id}`, { draftText }).then(() => {})} />

      <div className="flex flex-wrap gap-4">
        <ReadAloud text={data.chapter.draftText} />
        <button type="button" className="secondary-button" onClick={async () => {
          const d = await apiGet<ChapterResponse>(`/api/chapters/${id}`)
          await downloadDocx(chapterBlocks(d.chapter), d.chapter.title)
        }}>Download as a Word file</button>
      </div>

      {data.versions.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer text-xl text-navy">Earlier drafts</summary>
          {data.versions.map((v) => (
            <details key={v.id} className="mt-4">
              <summary className="cursor-pointer text-lg">Draft from {shortDate(v.createdAt)}</summary>
              <p className="mt-2 whitespace-pre-wrap">{v.text}</p>
            </details>
          ))}
        </details>
      )}

      <button type="button" className="danger-button" onClick={() => setConfirm(true)}>Remove this chapter</button>
      <ConfirmDialog open={confirm} onCancel={() => setConfirm(false)} onConfirm={async () => { await apiDelete(`/api/chapters/${chapter.id}`); nav('/book') }} />
    </Page>
  )
}
