import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Synthesis, Theme, ThemeWithCounts } from '../../shared/types'
import { AiRestingError, AiUnavailableError, RESTING_COPY, UNAVAILABLE_COPY, apiGet, apiPatch, apiPost } from '../api'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Page } from '../ui/Page'
import { ReadAloud } from '../ui/ReadAloud'
import { shortDate } from '../ui/dates'
import { downloadDocx, themeBlocks } from '../export'

type Sources = Record<string, { href: string; title: string }>
type ThemeResponse = {
  theme: Theme
  items: { kind: 'article' | 'story'; id: string; title: string; excerpt: string }[]
  synthesis: Synthesis | null
  versions: { version: number; createdAt: string }[]
  sources: Sources
}

function SynthesisView({ synthesis, sources }: { synthesis: Synthesis; sources: Sources }) {
  return (
    <div className="space-y-6">
      {synthesis.body.paragraphs.map((p, i) => (
        <div key={i} className="space-y-1">
          <p className="text-xl leading-relaxed">{p.text}</p>
          <p className="text-lg text-muted">
            from:{' '}
            {p.sources.filter((s) => sources[s]).map((s, j) => (
              <span key={s}>{j > 0 && ', '}<Link to={sources[s].href} className="underline">{sources[s].title}</Link></span>
            ))}
          </p>
        </div>
      ))}
    </div>
  )
}

export function ThemePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const [data, setData] = useState<ThemeResponse | null>(null)
  const [missing, setMissing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [aiState, setAiState] = useState<'ok' | 'resting' | 'unavailable'>('ok')
  const [renaming, setRenaming] = useState(false)
  const [name, setName] = useState('')
  const [others, setOthers] = useState<ThemeWithCounts[] | null>(null)
  const [mergeInto, setMergeInto] = useState<ThemeWithCounts | null>(null)
  const [oldVersion, setOldVersion] = useState<{ synthesis: Synthesis; sources: Sources } | null>(null)

  const load = () => apiGet<ThemeResponse>(`/api/themes/${id}`).then((d) => { setData(d); setName(d.theme.name) }, () => setMissing(true))
  useEffect(() => { void load() }, [id])

  async function synthesize() {
    setBusy(true)
    setAiState('ok')
    try {
      await apiPost(`/api/themes/${id}/synthesize`)
      await load()
    } catch (e) {
      setAiState(e instanceof AiRestingError ? 'resting' : e instanceof AiUnavailableError ? 'unavailable' : 'unavailable')
    } finally {
      setBusy(false)
    }
  }

  async function saveName() {
    if (!name.trim()) return
    await apiPatch(`/api/themes/${id}`, { name: name.trim() }).catch(() => {})
    setRenaming(false)
    await load()
  }

  if (missing) return <Page title="This topic isn't here"><p><Link to="/book" className="underline">Back to My book</Link></p></Page>
  if (!data) return <Page><p className="text-xl">Opening…</p></Page>
  const readText = data.synthesis?.body.paragraphs.map((p) => p.text).join('\n\n') ?? ''

  return (
    <Page>
      {renaming ? (
        <div className="space-y-3">
          <label className="block"><span className="block text-xl">New name for this topic</span>
            <input className="text-line mt-2" value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div className="flex gap-4">
            <button type="button" className="big-button" onClick={saveName}>Save the name</button>
            <button type="button" className="secondary-button" onClick={() => setRenaming(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <p className="text-lg text-muted">What I think about…</p>
          <h1 className="text-4xl text-navy">{data.theme.name}</h1>
          <button type="button" className="link-button" onClick={() => setRenaming(true)}>Rename this topic</button>
        </>
      )}

      {data.synthesis ? (
        <section className="card space-y-6">
          <SynthesisView synthesis={data.synthesis} sources={data.sources} />
          <div className="flex flex-wrap gap-4">
            <ReadAloud text={readText} />
            <button type="button" className="secondary-button" onClick={() => downloadDocx(themeBlocks(data.theme.name, data.synthesis!.body.paragraphs.map((p) => p.text)), data.theme.name)}>
              Download as a Word file
            </button>
          </div>
        </section>
      ) : (
        <p className="text-xl">The helper hasn't written this one up yet.</p>
      )}

      {aiState === 'resting' && <p role="status" className="rounded-xl bg-white p-4 text-xl">{RESTING_COPY}</p>}
      {aiState === 'unavailable' && <p role="alert" className="rounded-xl bg-white p-4 text-xl">{UNAVAILABLE_COPY}</p>}
      {aiState !== 'resting' && (
        <button type="button" className="big-button" disabled={busy} onClick={synthesize}>
          {busy ? 'Writing… this can take a minute' : data.synthesis ? 'Write this again with my newest thoughts' : 'Write up what I think about this'}
        </button>
      )}

      {data.versions.length > 1 && (
        <details className="card">
          <summary className="cursor-pointer text-xl text-navy">Earlier versions</summary>
          <ul className="mt-4 space-y-2">
            {data.versions.slice(1).map((v) => (
              <li key={v.version}>
                <button type="button" className="link-button" onClick={async () => setOldVersion(await apiGet(`/api/themes/${id}/versions/${v.version}`))}>
                  Version {v.version}, {shortDate(v.createdAt)}
                </button>
              </li>
            ))}
          </ul>
          {oldVersion && <div className="mt-6 border-t pt-6"><SynthesisView {...oldVersion} /></div>}
        </details>
      )}

      <section className="space-y-3">
        <h2 className="text-2xl">Where this comes from</h2>
        <ul className="space-y-3">
          {data.items.map((it) => (
            <li key={`${it.kind}:${it.id}`}>
              <Link to={it.kind === 'article' ? `/articles/${it.id}` : `/stories/${it.id}`} className="text-xl underline">{it.title}</Link>
              <span className="text-muted"> — {it.kind === 'article' ? 'article you saved' : 'your story'}</span>
            </li>
          ))}
        </ul>
      </section>

      <details className="card" onToggle={(e) => { if ((e.target as HTMLDetailsElement).open && !others) apiGet<{ themes: ThemeWithCounts[] }>('/api/themes').then((d) => setOthers(d.themes.filter((t) => t.id !== id))) }}>
        <summary className="cursor-pointer text-xl text-navy">Combine with another topic</summary>
        <p className="mt-3">Pick a topic to fold this one into:</p>
        <ul className="mt-3 space-y-2">
          {others?.map((t) => (
            <li key={t.id}><button type="button" className="link-button" onClick={() => setMergeInto(t)}>{t.name}</button></li>
          ))}
        </ul>
      </details>
      <ConfirmDialog
        open={!!mergeInto}
        message={`Put everything from "${data.theme.name}" into "${mergeInto?.name}"?`}
        yes="Yes, combine them"
        no="No, keep them apart"
        onCancel={() => setMergeInto(null)}
        onConfirm={async () => { await apiPost(`/api/themes/${id}/merge`, { intoId: mergeInto!.id }); nav(`/book/themes/${mergeInto!.id}`) }}
      />
    </Page>
  )
}
