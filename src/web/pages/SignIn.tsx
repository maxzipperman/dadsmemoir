import { useEffect, useState } from 'react'
import { apiGet, apiPost, ApiError } from '../api'

const LAST_PERSON = 'signin:person'

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [stage, setStage] = useState<'start' | 'code'>('start')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [people, setPeople] = useState<string[]>([])
  const [person, setPerson] = useState('')

  useEffect(() => {
    apiGet<{ people: string[] }>('/api/auth/people').then((d) => {
      setPeople(d.people)
      let last = ''
      try { last = localStorage.getItem(LAST_PERSON) ?? '' } catch { /* storage unavailable */ }
      setPerson(d.people.includes(last) ? last : d.people[0] ?? '')
    }, () => {})
  }, [])

  async function sendCode() {
    setBusy(true)
    setMessage(null)
    try {
      await apiPost('/api/auth/send-code', person ? { person } : {})
      try { if (person) localStorage.setItem(LAST_PERSON, person) } catch { /* storage unavailable */ }
      setStage('code')
    } catch (e) {
      setMessage(e instanceof ApiError && e.status === 429
        ? 'Several codes were sent recently. Please check your email, or wait an hour and try again.'
        : 'The email could not be sent just now. Please try again in a minute.')
    } finally {
      setBusy(false)
    }
  }

  async function verify() {
    setBusy(true)
    setMessage(null)
    try {
      await apiPost('/api/auth/verify', { code })
      onSignedIn()
    } catch {
      setMessage("That code didn't work. Check the newest email and try again, or ask for a new code.")
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-4xl text-navy">Welcome to your book</h1>
      {stage === 'start' ? (
        <>
          {people.length > 1 && (
            <label className="block">
              <span className="block text-xl">Who are you?</span>
              <select className="text-line mt-2 max-w-[320px]" value={person} onChange={(e) => setPerson(e.target.value)}>
                {people.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </label>
          )}
          <p>We'll send a code to your email. You'll stay signed in on this computer.</p>
          <button type="button" className="big-button" disabled={busy} onClick={sendCode}>
            Email me a code
          </button>
        </>
      ) : (
        <>
          <p>We sent a 6-digit code to {person ? `${person}'s` : 'your'} email. Type it here.</p>
          <label className="block">
            <span className="block text-lg">Your code</span>
            <input
              className="code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </label>
          <button type="button" className="big-button" disabled={busy || code.length !== 6} onClick={verify}>
            Open my book
          </button>
          <button type="button" className="link-button" disabled={busy} onClick={sendCode}>
            Send me a new code
          </button>
        </>
      )}
      {message && <p role="alert" className="text-accent">{message}</p>}
    </div>
  )
}
