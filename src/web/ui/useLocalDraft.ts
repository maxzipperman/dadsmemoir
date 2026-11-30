import { useEffect, useRef } from 'react'

const k = (key: string) => `draft:${key}`

/**
 * Keeps an unsent text box on this computer so it survives a closed tab or window.
 * Restores once per key (when the box is empty) and returns a function to clear it after a successful send.
 */
export function useLocalDraft(key: string | null, value: string, setValue: (v: string) => void): () => void {
  const restoredFor = useRef<string | null>(null)
  useEffect(() => {
    if (!key || restoredFor.current === key) return
    restoredFor.current = key
    try {
      const saved = localStorage.getItem(k(key))
      if (saved && !value) setValue(saved)
    } catch { /* storage unavailable */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  useEffect(() => {
    if (!key || restoredFor.current !== key) return
    try {
      if (value) localStorage.setItem(k(key), value)
      else localStorage.removeItem(k(key))
    } catch { /* storage unavailable */ }
  }, [key, value])
  return () => {
    if (!key) return
    try { localStorage.removeItem(k(key)) } catch { /* storage unavailable */ }
  }
}
