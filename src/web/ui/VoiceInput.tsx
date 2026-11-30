import { useId, useRef, useState } from 'react'
import { useSpeech } from './useSpeech'

export function VoiceInput({ value, onChange, label, rows = 6, autoFocus }: {
  value: string
  onChange(v: string): void
  label: string
  rows?: number
  autoFocus?: boolean
}) {
  const id = useId()
  const speech = useSpeech()
  const [interim, setInterim] = useState('')
  const latest = useRef(value)
  latest.current = value

  function toggle() {
    if (speech.listening) {
      speech.stop()
      setInterim('')
      return
    }
    speech.start((text) => {
      const cur = latest.current
      const next = cur ? `${cur.replace(/\s+$/, '')} ${text}` : text
      latest.current = next
      onChange(next)
      setInterim('')
    }, setInterim)
  }

  return (
    <div className="space-y-3">
      <label htmlFor={id} className="block text-xl">{label}</label>
      <textarea
        id={id}
        className="text-box"
        rows={rows}
        value={value}
        autoFocus={autoFocus}
        onChange={(e) => onChange(e.target.value)}
      />
      {interim && <p className="text-muted italic" aria-live="polite">{interim}…</p>}
      {speech.supported && (
        <button type="button" className={speech.listening ? 'talk-button talking' : 'talk-button'} onClick={toggle}>
          {speech.listening ? 'Stop talking' : 'Talk'}
        </button>
      )}
      {speech.error && <p role="alert" className="text-accent">{speech.error}</p>}
    </div>
  )
}
