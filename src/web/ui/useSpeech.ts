import { useCallback, useEffect, useRef, useState } from 'react'

export const MIC_PERMISSION_COPY =
  "Chrome needs permission to use your microphone. Click the microphone symbol at the right end of the address bar and choose Allow."
export const MIC_STOPPED_COPY = "The microphone stopped. Click 'Talk' to start again, or type instead."

type Rec = {
  continuous: boolean
  interimResults: boolean
  lang: string
  onresult: ((e: any) => void) | null
  onerror: ((e: any) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
}

const getCtor = (): (new () => Rec) | undefined =>
  typeof window === 'undefined' ? undefined : (window as any).webkitSpeechRecognition ?? (window as any).SpeechRecognition

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis?.getVoices?.() ?? []
  return voices.find((v) => v.lang === 'en-US' && v.name.includes('Samantha')) ?? voices.find((v) => v.lang === 'en-US')
}

export function useSpeech() {
  const supported = !!getCtor()
  const [listening, setListening] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<Rec | null>(null)
  const wantRef = useRef(false)

  const stop = useCallback(() => {
    wantRef.current = false
    setListening(false)
    recRef.current?.stop()
    recRef.current = null
  }, [])

  const start = useCallback((onText: (finalText: string) => void, onInterim?: (t: string) => void) => {
    const Ctor = getCtor()
    if (!Ctor) return
    setError(null)
    wantRef.current = true
    const rec = new Ctor()
    rec.continuous = true
    rec.interimResults = true
    rec.lang = 'en-US'
    rec.onresult = (e: any) => {
      let interim = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        const text = String(r[0]?.transcript ?? '').trim()
        if (!text) continue
        if (r.isFinal) onText(text)
        else interim += (interim ? ' ' : '') + text
      }
      onInterim?.(interim)
    }
    rec.onerror = (e: any) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return
      wantRef.current = false
      setListening(false)
      setError(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? MIC_PERMISSION_COPY : MIC_STOPPED_COPY)
    }
    rec.onend = () => {
      // Chrome ends recognition after silence; keep listening while the person wants to talk.
      if (wantRef.current && recRef.current === rec) {
        try { rec.start() } catch { setListening(false); wantRef.current = false }
      } else {
        setListening(false)
      }
    }
    recRef.current = rec
    try {
      rec.start()
      setListening(true)
    } catch {
      setError(MIC_STOPPED_COPY)
      wantRef.current = false
    }
  }, [])

  const speak = useCallback((text: string) => new Promise<void>((resolve) => {
    const synth = window.speechSynthesis
    if (!synth || typeof SpeechSynthesisUtterance === 'undefined') return resolve()
    synth.cancel()
    const u = new SpeechSynthesisUtterance(text)
    const voice = pickVoice()
    if (voice) u.voice = voice
    u.rate = 0.95
    u.onend = () => resolve()
    u.onerror = () => resolve()
    synth.speak(u)
  }), [])

  const cancelSpeech = useCallback(() => { window.speechSynthesis?.cancel() }, [])

  useEffect(() => () => { wantRef.current = false; recRef.current?.stop() }, [])

  return { supported, listening, start, stop, error, speak, cancelSpeech }
}
