import { useEffect, useRef, useState } from 'react'

export type SaveStatus = 'saved' | 'saving' | 'offline'

const draftKey = (key: string) => `draft:${key}`

function readDraft(key: string): string | null {
  try { return localStorage.getItem(draftKey(key)) } catch { return null }
}
function writeDraft(key: string, v: string) {
  try { localStorage.setItem(draftKey(key), v) } catch { /* storage unavailable */ }
}
function clearDraft(key: string) {
  try { localStorage.removeItem(draftKey(key)) } catch { /* storage unavailable */ }
}

export const STATUS_COPY: Record<SaveStatus, string> = {
  saved: 'Saved',
  saving: 'Saving…',
  offline: "Not connected. Your words are kept on this computer and will save when you're back online.",
}

/**
 * Saves `value` after it stops changing for `delayMs`, keeping a copy in localStorage
 * until the save succeeds so nothing is lost if the tab closes or the network drops.
 */
export function useAutosave(
  key: string,
  value: string,
  save: (v: string) => Promise<void>,
  opts: { delayMs?: number } = {},
): { status: SaveStatus; restored: string | null } {
  const delay = opts.delayMs ?? 1500
  const [status, setStatus] = useState<SaveStatus>('saved')
  const [restored] = useState<string | null>(() => {
    const d = readDraft(key)
    return d !== null && d !== value ? d : null
  })
  const first = useRef(true)
  const pending = useRef(false)
  const latest = useRef(value)
  const saveRef = useRef(save)
  saveRef.current = save
  latest.current = value

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    writeDraft(key, value)
    pending.current = true
    const t = setTimeout(async () => {
      pending.current = false
      setStatus('saving')
      try {
        await saveRef.current(value)
        if (latest.current === value) clearDraft(key)
        setStatus('saved')
      } catch {
        setStatus('offline')
      }
    }, delay)
    return () => clearTimeout(t)
  }, [key, value, delay])

  // Leaving the page or closing the editor before the delay: save right away.
  useEffect(() => {
    const flush = () => {
      if (!pending.current) return
      pending.current = false
      const v = latest.current
      saveRef.current(v).then(() => { if (latest.current === v) clearDraft(key) }, () => {})
    }
    window.addEventListener('pagehide', flush)
    return () => { window.removeEventListener('pagehide', flush); flush() }
  }, [key])

  // Retry when the browser comes back online.
  useEffect(() => {
    const onOnline = () => {
      const d = readDraft(key)
      if (d === null) return
      saveRef.current(d).then(() => { clearDraft(key); setStatus('saved') }, () => setStatus('offline'))
    }
    window.addEventListener('online', onOnline)
    return () => window.removeEventListener('online', onOnline)
  }, [key])

  return { status, restored }
}
