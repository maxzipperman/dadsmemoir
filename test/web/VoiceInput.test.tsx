import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { VoiceInput } from '../../src/web/ui/VoiceInput'
import { FakeRecognition, installFakeSpeech, uninstallFakeSpeech } from './fakeSpeech'

function Harness({ initial }: { initial: string }) {
  const [v, setV] = useState(initial)
  return <VoiceInput label="Your answer" value={v} onChange={setV} />
}

describe('VoiceInput', () => {
  beforeEach(() => { installFakeSpeech() })
  afterEach(() => uninstallFakeSpeech())

  it('appends final speech to existing text', async () => {
    render(<Harness initial="I said" />)
    await userEvent.click(screen.getByRole('button', { name: 'Talk' }))
    expect(screen.getByRole('button', { name: 'Stop talking' })).toBeInTheDocument()
    act(() => FakeRecognition.latest().emitFinal('hello there'))
    expect(screen.getByLabelText('Your answer')).toHaveValue('I said hello there')
  })

  it('keeps text and explains when the microphone is not allowed', async () => {
    render(<Harness initial="keep me" />)
    await userEvent.click(screen.getByRole('button', { name: 'Talk' }))
    act(() => FakeRecognition.latest().emitError('not-allowed'))
    expect(screen.getByLabelText('Your answer')).toHaveValue('keep me')
    expect(screen.getByRole('alert')).toHaveTextContent('Chrome needs permission to use your microphone')
  })

  it('hides the Talk button when speech is not supported', () => {
    uninstallFakeSpeech()
    render(<Harness initial="" />)
    expect(screen.queryByRole('button', { name: 'Talk' })).toBeNull()
  })
})
