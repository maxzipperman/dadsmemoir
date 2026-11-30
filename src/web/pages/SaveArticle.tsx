import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { apiPost } from '../api'
import { BOOKMARKLET_HREF } from '../generated/bookmarklet'
import { Page } from '../ui/Page'
import { VoiceInput } from '../ui/VoiceInput'
import { useLocalDraft } from '../ui/useLocalDraft'

export function SaveArticle() {
  const [url, setUrl] = useState('')
  const [reaction, setReaction] = useState('')
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'duplicate' | 'error' | 'bad'>('idle')
  const [articleId, setArticleId] = useState<string | null>(null)
  const clearDraft = useLocalDraft('save-reaction', reaction, setReaction)
  // React rewrites javascript: links into an error, so the bookmarklet is set on the element directly.
  const bookmarkletRef = useRef<HTMLAnchorElement>(null)
  useEffect(() => { bookmarkletRef.current?.setAttribute('href', BOOKMARKLET_HREF) }, [])

  async function save() {
    const u = url.trim()
    if (!/^https?:\/\//i.test(u)) return setState('bad')
    setState('saving')
    try {
      const res = await apiPost<{ article: { id: string }; duplicate: boolean }>('/api/articles/from-url', { url: u, reaction })
      setArticleId(res.article.id)
      setState(res.duplicate ? 'duplicate' : 'saved')
      setUrl('')
      setReaction('')
      clearDraft()
    } catch {
      setState('error')
    }
  }

  return (
    <Page title="Save an article">
      <section className="space-y-4">
        <h2 className="text-2xl">The easy way: the Save button</h2>
        <p>
          When you're reading something online — a news story or a Facebook post — click <strong>Save to My Book</strong> on
          the bar under the address bar. A small window opens and asks what you think.
        </p>
        <details className="card">
          <summary className="cursor-pointer text-xl text-navy">Set up the Save button (one time)</summary>
          <ol className="mt-4 list-decimal space-y-3 pl-6">
            <li>Make sure the bookmarks bar is showing. In Chrome, press ⌘ Shift B.</li>
            <li>Drag this green button up onto the bar under the address bar:</li>
          </ol>
          <p className="mt-4">
            <a
              ref={bookmarkletRef}
              href="#save-to-my-book"
              onClick={(e) => e.preventDefault()}
              className="inline-flex min-h-[64px] items-center rounded-2xl bg-[#2f6b3a] px-6 text-xl text-white"
            >
              Save to My Book
            </a>
          </p>
          <ol start={3} className="mt-4 list-decimal space-y-3 pl-6">
            <li>That's it. Next time you read something worth keeping, click it.</li>
          </ol>
        </details>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl">Or paste a link</h2>
        <label className="block">
          <span className="block text-xl">Paste a link here</span>
          <input className="text-line mt-2" value={url} onChange={(e) => { setUrl(e.target.value); setState('idle') }} placeholder="https://…" />
        </label>
        <VoiceInput label="What do you think about it? (you can add this later)" value={reaction} onChange={setReaction} rows={4} />
        <button type="button" className="big-button" disabled={state === 'saving' || !url.trim()} onClick={save}>
          {state === 'saving' ? 'Saving…' : 'Save'}
        </button>
        {state === 'bad' && <p role="alert" className="text-accent">That doesn't look like a link. It should start with https://</p>}
        {state === 'error' && <p role="alert" className="text-accent">It didn't save. Please try again in a minute.</p>}
        {(state === 'saved' || state === 'duplicate') && articleId && (
          <p role="status" className="text-xl">
            {state === 'saved' ? 'Saved to your book. ' : 'You saved this one before. I added your new thoughts to it. '}
            <Link to={`/articles/${articleId}`} className="underline">Open it</Link>
          </p>
        )}
      </section>

      <p className="text-xl"><Link to="/articles" className="underline">See everything I've saved →</Link></p>
    </Page>
  )
}
