import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AiRestingError, AiUnavailableError, RESTING_COPY, UNAVAILABLE_COPY, apiPost } from '../api'
import { Page } from '../ui/Page'
import { ReadAloud } from '../ui/ReadAloud'
import { VoiceInput } from '../ui/VoiceInput'
import { useSpeech } from '../ui/useSpeech'

type Line = { role: 'partner' | 'him'; text: string }
const SILENCE_MS = 4000

export function TellStory() {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const speech = useSpeech()
  const [convId, setConvId] = useState<string | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [resting, setResting] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [noPushback, setNoPushback] = useState(false)
  const [talkMode, setTalkMode] = useState(false)
  const [heard, setHeard] = useState('')
  const [interim, setInterim] = useState('')
  const [finishing, setFinishing] = useState(false)
  const [finishError, setFinishError] = useState(false)
  const [startError, setStartError] = useState(false)

  const heardRef = useRef('')
  const silenceTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const talkRef = useRef(false)
  const started = useRef(false)

  useEffect(() => {
    if (started.current) return
    started.current = true
    const body: Record<string, unknown> = {}
    if (params.get('article')) body.articleId = params.get('article')
    if (params.get('prompt')) body.promptId = Number(params.get('prompt'))
    apiPost<{ conversation: { id: string }; question: string }>('/api/conversations', body).then(
      (d) => { setConvId(d.conversation.id); setLines([{ role: 'partner', text: d.question }]) },
      () => setStartError(true),
    )
  }, [params])

  const lastQuestion = [...lines].reverse().find((l) => l.role === 'partner')?.text ?? ''

  const clearSilence = () => { if (silenceTimer.current) { clearTimeout(silenceTimer.current); silenceTimer.current = null } }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const listen = useCallback(() => {
    heardRef.current = ''
    setHeard('')
    setInterim('')
    speech.start(
      (text) => {
        heardRef.current = heardRef.current ? `${heardRef.current} ${text}` : text
        setHeard(heardRef.current)
        setInterim('')
        clearSilence()
        silenceTimer.current = setTimeout(() => { void sendHeard() }, SILENCE_MS)
      },
      (t) => {
        setInterim(t)
        if (heardRef.current && t) {
          clearSilence()
          silenceTimer.current = setTimeout(() => { void sendHeard() }, SILENCE_MS)
        }
      },
    )
  }, [speech])

  async function requestReply(text: string | null): Promise<string | null> {
    if (!convId) return null
    setBusy(true)
    setUnavailable(false)
    try {
      const { reply } = await apiPost<{ reply: string }>(`/api/conversations/${convId}/answer`, text ? { text } : {})
      setLines((l) => [...l, { role: 'partner', text: reply }])
      return reply
    } catch (e) {
      if (e instanceof AiRestingError) setResting(true)
      else setUnavailable(true)
      return null
    } finally {
      setBusy(false)
    }
  }

  async function sendText(text: string) {
    const t = text.trim()
    if (!t || !convId) return
    setLines((l) => [...l, { role: 'him', text: t }])
    const reply = await requestReply(t)
    if (talkRef.current && reply) {
      await speech.speak(reply)
      if (talkRef.current) listen()
    }
  }

  async function sendHeard() {
    clearSilence()
    const text = heardRef.current.trim()
    if (!text) return
    speech.stop()
    heardRef.current = ''
    setHeard('')
    setInterim('')
    await sendText(text)
  }

  async function startTalk() {
    talkRef.current = true
    setTalkMode(true)
    await speech.speak(lastQuestion)
    if (talkRef.current) listen()
  }

  function stopTalk() {
    talkRef.current = false
    setTalkMode(false)
    clearSilence()
    speech.stop()
    speech.cancelSpeech()
    if (heardRef.current) setDraft((d) => (d ? `${d} ${heardRef.current}` : heardRef.current))
  }

  async function another() {
    if (!convId) return
    setBusy(true)
    try {
      const { question } = await apiPost<{ question: string }>(`/api/conversations/${convId}/another`)
      setLines((l) => [...l, { role: 'partner', text: question }])
      if (talkRef.current) { speech.stop(); await speech.speak(question); listen() }
    } finally {
      setBusy(false)
    }
  }

  async function togglePushback() {
    if (!convId) return
    const on = !noPushback
    setNoPushback(on)
    await apiPost(`/api/conversations/${convId}/no-pushback`, { on }).catch(() => {})
  }

  async function finish() {
    if (!convId) return
    stopTalk()
    setFinishing(true)
    setFinishError(false)
    try {
      if (draft.trim()) {
        await sendText(draft)
        setDraft('')
      }
      const { story } = await apiPost<{ story: { id: string } }>(`/api/conversations/${convId}/finish`)
      nav(`/stories/${story.id}`)
    } catch {
      setFinishError(true)
    } finally {
      setFinishing(false)
    }
  }

  useEffect(() => () => { talkRef.current = false; clearSilence() }, [])

  if (startError) return <Page title="Tell a story"><p className="text-xl">{UNAVAILABLE_COPY}</p></Page>

  return (
    <Page title="Tell a story">
      {lines.length === 0 && <p className="text-xl">Thinking of a good question…</p>}
      <div className="space-y-5">
        {lines.map((l, i) => (
          <p key={i} className={l.role === 'partner' ? 'text-2xl leading-snug text-navy' : 'border-l-4 border-navy/30 pl-4 text-xl'}>
            {l.text}
          </p>
        ))}
      </div>
      {lastQuestion && !talkMode && <ReadAloud text={lastQuestion} />}

      {resting && <p role="status" className="rounded-xl bg-white p-4 text-xl">{RESTING_COPY}</p>}
      {unavailable && (
        <div role="alert" className="space-y-3 rounded-xl bg-white p-4">
          <p className="text-xl">{UNAVAILABLE_COPY}</p>
          <button type="button" className="secondary-button" disabled={busy} onClick={() => requestReply(null)}>Try again</button>
        </div>
      )}

      {talkMode ? (
        <section className="card space-y-4">
          <p className="text-lg text-muted">{speech.listening ? "I'm listening…" : busy ? 'Thinking…' : ' '}</p>
          <p className="min-h-[3em] text-xl">{heard}{interim && <span className="text-muted"> {interim}</span>}</p>
          <button type="button" className="big-button" onClick={() => void sendHeard()} disabled={!heard && !interim}>I'm done talking</button>
          <button type="button" className="secondary-button" onClick={stopTalk}>Type instead</button>
          {speech.error && <p role="alert" className="text-accent">{speech.error}</p>}
        </section>
      ) : (
        <section className="space-y-4">
          <VoiceInput label="Your answer" value={draft} onChange={setDraft} rows={6} />
          <button type="button" className="big-button" disabled={busy || !draft.trim() || !convId}
            onClick={() => { const t = draft; setDraft(''); void sendText(t) }}>
            {busy ? 'Thinking…' : 'Send'}
          </button>
          {speech.supported && <button type="button" className="secondary-button w-full" disabled={!convId} onClick={() => void startTalk()}>Talk with me</button>}
        </section>
      )}

      <div className="flex flex-col gap-4 border-t border-navy/20 pt-6">
        {!resting && (
          <>
            <button type="button" className="secondary-button" disabled={busy || !convId} onClick={another}>Ask me something else</button>
            <button type="button" className="secondary-button" disabled={!convId} onClick={togglePushback}>
              {noPushback ? 'Okay to challenge me again' : 'Just listen today'}
            </button>
          </>
        )}
        <button type="button" className="big-button" disabled={finishing || !convId} onClick={finish}>
          {finishing ? 'Saving your story…' : "I'm done for today"}
        </button>
        {finishError && <p role="alert" className="text-accent">Your words are saved, but the story didn't finish. Please try again in a minute.</p>}
      </div>
    </Page>
  )
}
