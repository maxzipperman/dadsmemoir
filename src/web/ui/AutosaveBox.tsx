import { useEffect, useId, useRef, useState } from 'react'
import { STATUS_COPY, useAutosave } from './useAutosave'
import { useSpeech } from './useSpeech'

/** A text box that saves itself. Used for editing comments, stories and chapter drafts. */
export function AutosaveBox({ storageKey, initial, save, label, rows = 6, className = 'text-box' }: {
  storageKey: string
  initial: string
  save: (v: string) => Promise<void>
  label: string
  rows?: number
  className?: string
}) {
  const id = useId()
  const [value, setValue] = useState(initial)
  const latest = useRef(value)
  latest.current = value
  const { status, restored } = useAutosave(storageKey, value, save)
  const speech = useSpeech()
  useEffect(() => {
    if (restored !== null) setValue(restored)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function talk() {
    if (speech.listening) return speech.stop()
    speech.start((t) => {
      const cur = latest.current
      const next = cur ? `${cur.replace(/\s+$/, '')} ${t}` : t
      latest.current = next
      setValue(next)
    })
  }

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-lg text-muted">{label}</label>
      <textarea id={id} className={className} rows={rows} value={value} onChange={(e) => setValue(e.target.value)} />
      <div className="flex flex-wrap items-center gap-4">
        <p className="text-lg text-muted" aria-live="polite">{STATUS_COPY[status]}</p>
        {speech.supported && (
          <button type="button" className={speech.listening ? 'talk-button talking' : 'talk-button'} onClick={talk}>
            {speech.listening ? 'Stop talking' : 'Talk'}
          </button>
        )}
      </div>
      {speech.error && <p role="alert" className="text-accent">{speech.error}</p>}
    </div>
  )
}
