import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import type { PagePayload } from '../../bookmarklet/bookmarklet'
import { apiPost } from '../api'
import { VoiceInput } from '../ui/VoiceInput'
import { useLocalDraft } from '../ui/useLocalDraft'

type Stage = 'waiting' | 'ready' | 'saving' | 'saved' | 'error'

const isFacebook = (url: string) => { try { return /(^|\.)facebook\.com$/i.test(new URL(url).hostname) } catch { return false } }

export function Capture() {
  const [params] = useSearchParams()
  const [page, setPage] = useState<PagePayload | null>(null)
  const [stage, setStage] = useState<Stage>('waiting')
  const [reaction, setReaction] = useState('')
  const [duplicate, setDuplicate] = useState(false)
  const gotPage = useRef(false)
  const clearDraft = useLocalDraft(page?.url ? `capture:${page.url}` : null, reaction, setReaction)

  useEffect(() => {
    const opener = window.opener as Window | null
    const onMessage = (e: MessageEvent) => {
      if (!opener || e.source !== opener) return
      if (!e.data || e.data.type !== 'dadsbook:page' || !e.data.payload) return
      gotPage.current = true
      setPage(e.data.payload as PagePayload)
      setStage('ready')
    }
    window.addEventListener('message', onMessage)
    try { opener?.postMessage({ type: 'dadsbook:ready' }, '*') } catch { /* opener gone */ }
    const t = setTimeout(() => {
      if (gotPage.current) return
      setPage({
        url: params.get('u') ?? '',
        title: params.get('t') ?? '',
        siteName: '',
        selectionText: params.get('s') ?? '',
        pageText: '',
        links: [],
      })
      setStage('ready')
    }, 3000)
    return () => { window.removeEventListener('message', onMessage); clearTimeout(t) }
  }, [params])

  async function save() {
    if (!page) return
    setStage('saving')
    try {
      const res = await apiPost<{ duplicate: boolean }>('/api/articles/capture', { ...page, reaction })
      setDuplicate(res.duplicate)
      clearDraft()
      setStage('saved')
      setTimeout(() => window.close(), res.duplicate ? 3500 : 2000)
    } catch {
      setStage('error')
    }
  }

  const wholeFacebookPage = !!page && isFacebook(page.url) && !page.selectionText && page.pageText.length > 15000

  return (
    <div className="mx-auto max-w-[680px] space-y-6 px-6 py-6">
      {stage === 'waiting' && <p className="text-2xl">Getting the article…</p>}
      {page && stage !== 'saved' && (
        <>
          <p className="text-lg text-muted">Saving to your book:</p>
          <h1 className="text-3xl leading-snug text-navy">{page.title || page.url || 'This page'}</h1>
          {wholeFacebookPage && (
            <p className="rounded-xl bg-white p-4 text-lg">
              This looks like your whole Facebook page. For best results, click the post's date to open just that post,
              then click Save to My Book again.
            </p>
          )}
          <VoiceInput label="What do you think about this?" value={reaction} onChange={setReaction} rows={7} autoFocus />
          <div className="flex flex-col gap-4">
            <button type="button" className="big-button" disabled={stage === 'saving'} onClick={save}>
              {stage === 'saving' ? 'Saving…' : 'Save'}
            </button>
            <button type="button" className="secondary-button" onClick={() => window.close()}>Cancel</button>
          </div>
          {stage === 'error' && (
            <p role="alert" className="text-accent">It didn't save. Please check the internet connection and click Save again.</p>
          )}
        </>
      )}
      {stage === 'saved' && (
        <p className="text-3xl text-navy" role="status">
          {duplicate ? 'You saved this one before. I added your new thoughts to it.' : 'Saved to your book.'}
        </p>
      )}
    </div>
  )
}
