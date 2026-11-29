import { useState } from 'react'
import { apiPost, ApiError } from '../api'

export function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [stage, setStage] = useState<'start' | 'code'>('start')
  const [code, setCode] = useState('')
  const [message, setMessage] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function sendCode() {
    setBusy(true)
    setMessage(null)
    try {
      await apiPost('/api/auth/send-code')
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
          <p>We'll send a code to your email. You'll stay signed in on this computer.</p>
          <button type="button" className="big-button" disabled={busy} onClick={sendCode}>
            Email me a code
          </button>
        </>
      ) : (
        <>
          <p>We sent a 6-digit code to your email. Type it here.</p>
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
