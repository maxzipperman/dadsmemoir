import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, renderHook, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TellStory } from '../../src/web/pages/TellStory'
import { ArticlePage } from '../../src/web/pages/Article'
import { Capture } from '../../src/web/pages/Capture'
import { VoiceInput } from '../../src/web/ui/VoiceInput'
import { useAutosave } from '../../src/web/ui/useAutosave'
import { FakeRecognition, installFakeSpeech, uninstallFakeSpeech } from './fakeSpeech'

const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
afterEach(() => { vi.useRealTimers(); uninstallFakeSpeech() })

const storyPage = () => render(
  <MemoryRouter initialEntries={['/story']}><Routes><Route path="/story" element={<TellStory />} /></Routes></MemoryRouter>,
)

describe('Tell a story keeps his words', () => {
  it('picks up an unfinished conversation instead of starting over', async () => {
    const urls: string[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      urls.push(`${init?.method ?? 'GET'} ${url}`)
      if (url === '/api/conversations/unfinished') return jsonRes({ conversation: { id: 'old', messages: [
        { role: 'partner', text: 'Where did you grow up?' }, { role: 'him', text: 'Albany, by the river.' },
      ] } })
      return jsonRes({ conversation: { id: 'new' }, question: 'A new question?' })
    }))
    storyPage()
    expect(await screen.findByText('Albany, by the river.')).toBeInTheDocument()
    expect(screen.getByText("Welcome back. Here's where you left off.")).toBeInTheDocument()
    expect(urls).not.toContain('POST /api/conversations')
  })

  it('puts his answer back in the box when the network drops', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === '/api/conversations/unfinished') return jsonRes({ conversation: null })
      if (url.endsWith('/answer')) throw new TypeError('Failed to fetch')
      return jsonRes({ conversation: { id: 'c1' }, question: 'Where did you grow up?' })
    }))
    storyPage()
    await screen.findByText('Where did you grow up?')
    await userEvent.type(screen.getByLabelText('Your answer'), 'On Elm Street.')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText(/Not connected/)).toBeInTheDocument()
    expect(screen.getByLabelText('Your answer')).toHaveValue('On Elm Street.')
    expect(screen.queryByText(/Your words are saved/)).toBeNull()
  })
})

describe('microphone and typing together', () => {
  it('keeps words he typed while the microphone was on', async () => {
    installFakeSpeech()
    function Harness() { const [v, setV] = useState(''); return <VoiceInput label="Box" value={v} onChange={setV} /> }
    render(<Harness />)
    await userEvent.click(screen.getByRole('button', { name: 'Talk' }))
    act(() => FakeRecognition.latest().emitFinal('one'))
    await userEvent.type(screen.getByLabelText('Box'), ' typed')
    act(() => FakeRecognition.latest().emitFinal('two'))
    expect(screen.getByLabelText('Box')).toHaveValue('one typed two')
  })
})

describe('local copies of unsent writing', () => {
  it('brings back a half-written thought on an article', async () => {
    localStorage.setItem('draft:thought:a1', 'half a thought')
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ article: { id: 'a1', title: 'T', url: null, createdAt: '2026-12-01' }, comments: [], themes: [] })))
    render(<MemoryRouter initialEntries={['/articles/a1']}><Routes><Route path="/articles/:id" element={<ArticlePage />} /></Routes></MemoryRouter>)
    expect(await screen.findByLabelText('Add a thought')).toHaveValue('half a thought')
  })

  it('brings back an unsent reaction in the Save window', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    localStorage.setItem('draft:capture:https://news.com/a', 'my reaction')
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({})))
    render(<MemoryRouter initialEntries={['/capture?u=https%3A%2F%2Fnews.com%2Fa&t=News']}><Capture /></MemoryRouter>)
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(await screen.findByLabelText('What do you think about this?')).toHaveValue('my reaction')
  })
})

describe('autosave on leaving', () => {
  it('saves right away when the editor closes before the delay', async () => {
    vi.useFakeTimers()
    const save = vi.fn(async () => {})
    const { rerender, unmount } = renderHook(({ v }) => useAutosave('leave', v, save), { initialProps: { v: 'a' } })
    rerender({ v: 'ab' })
    unmount()
    expect(save).toHaveBeenCalledWith('ab')
  })
})
