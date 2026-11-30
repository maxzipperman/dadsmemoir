import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import type { Article, Comment, Theme } from '../../shared/types'
import { apiDelete, apiGet, apiPatch, apiPost } from '../api'
import { AutosaveBox } from '../ui/AutosaveBox'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { Page } from '../ui/Page'
import { ReadAloud } from '../ui/ReadAloud'
import { VoiceInput } from '../ui/VoiceInput'
import { useLocalDraft } from '../ui/useLocalDraft'
import { niceDate, shortDate } from '../ui/dates'

export function ArticlePage() {
  const { id } = useParams()
  const nav = useNavigate()
  const [article, setArticle] = useState<Article | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [themes, setThemes] = useState<Theme[]>([])
  const [missing, setMissing] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const [confirm, setConfirm] = useState<{ kind: 'article' | 'comment'; id: string } | null>(null)
  const clearDraft = useLocalDraft(id ? `thought:${id}` : null, draft, setDraft)

  useEffect(() => {
    apiGet<{ article: Article; comments: Comment[]; themes: Theme[] }>(`/api/articles/${id}`).then(
      (d) => { setArticle(d.article); setComments(d.comments); setThemes(d.themes ?? []) },
      () => setMissing(true),
    )
  }, [id])

  async function addThought() {
    if (!draft.trim()) return
    setSaving(true)
    setSaveError(false)
    try {
      const { comment } = await apiPost<{ comment: Comment }>(`/api/articles/${id}/comments`, { text: draft })
      setComments((c) => [...c, comment])
      setDraft('')
      clearDraft()
    } catch {
      setSaveError(true)
    } finally {
      setSaving(false)
    }
  }

  async function doRemove() {
    if (!confirm) return
    await apiDelete(confirm.kind === 'article' ? `/api/articles/${confirm.id}` : `/api/comments/${confirm.id}`)
    if (confirm.kind === 'article') nav('/articles')
    else setComments((c) => c.filter((x) => x.id !== confirm.id))
    setConfirm(null)
  }

  if (missing) return <Page title="This article isn't here"><p>It may have been removed. <Link to="/articles" className="underline">See your saved articles</Link>.</p></Page>
  if (!article) return <Page><p className="text-xl">Opening…</p></Page>

  const captured = article.bodyText || article.postText || ''
  return (
    <Page title={article.title}>
      <p className="text-lg text-muted">
        {[article.sharedBy ? `Shared by ${article.sharedBy}` : null, article.siteName, `saved ${shortDate(article.createdAt)}`].filter(Boolean).join(' · ')}
      </p>
      {themes.length > 0 && (
        <p className="text-lg">Topics: {themes.map((t, i) => (
          <span key={t.id}>{i > 0 && ', '}<Link to={`/book/themes/${t.id}`} className="underline">{t.name}</Link></span>
        ))}</p>
      )}
      {article.summary && <p className="text-xl">{article.summary}</p>}
      <div className="flex flex-wrap gap-4">
        {article.url && <a href={article.storyUrl || article.url} target="_blank" rel="noreferrer" className="secondary-button">Open the original</a>}
        <Link to={`/story?article=${article.id}`} className="secondary-button">Talk about this</Link>
      </div>
      {captured && (
        <details className="card">
          <summary className="cursor-pointer text-xl text-navy">Show the article</summary>
          {article.postText && article.bodyText && (
            <div className="mt-4 rounded-xl bg-cream p-4"><p className="text-lg text-muted">The Facebook post:</p><p className="whitespace-pre-wrap">{article.postText}</p></div>
          )}
          <div className="mt-4"><ReadAloud text={captured} /></div>
          <div className="mt-4 whitespace-pre-wrap">{captured}</div>
        </details>
      )}

      <section className="space-y-6">
        <h2 className="text-3xl text-navy">My thoughts</h2>
        {comments.length === 0 && <p>No thoughts yet.</p>}
        {comments.map((c) => (
          <div key={c.id} className="card space-y-3">
            <AutosaveBox
              storageKey={`comment:${c.id}`}
              initial={c.text}
              label={`Your thought from ${niceDate(c.createdAt)}`}
              rows={4}
              save={(text) => apiPatch(`/api/comments/${c.id}`, { text }).then(() => {})}
            />
            <button type="button" className="link-button text-accent" onClick={() => setConfirm({ kind: 'comment', id: c.id })}>Remove this thought</button>
          </div>
        ))}
        <div className="card space-y-4">
          <VoiceInput label="Add a thought" value={draft} onChange={setDraft} rows={5} />
          <button type="button" className="big-button" disabled={saving || !draft.trim()} onClick={addThought}>
            {saving ? 'Saving…' : 'Save thought'}
          </button>
          {saveError && <p role="alert" className="text-accent">It didn't save. Your words are still in the box — try again in a minute.</p>}
        </div>
      </section>

      <button type="button" className="danger-button" onClick={() => setConfirm({ kind: 'article', id: article.id })}>Remove this article</button>
      <ConfirmDialog open={!!confirm} onCancel={() => setConfirm(null)} onConfirm={doRemove} />
    </Page>
  )
}
