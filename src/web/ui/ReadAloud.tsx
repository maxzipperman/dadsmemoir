import { useState } from 'react'
import { useSpeech } from './useSpeech'

export function ReadAloud({ text }: { text: string }) {
  const { speak, cancelSpeech } = useSpeech()
  const [reading, setReading] = useState(false)
  if (typeof window === 'undefined' || !window.speechSynthesis || !text.trim()) return null
  return (
    <button
      type="button"
      className="secondary-button"
      onClick={async () => {
        if (reading) {
          cancelSpeech()
          setReading(false)
          return
        }
        setReading(true)
        await speak(text)
        setReading(false)
      }}
    >
      {reading ? 'Stop reading' : 'Read this to me'}
    </button>
  )
}
