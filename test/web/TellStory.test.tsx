import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { TellStory } from '../../src/web/pages/TellStory'
import { FakeRecognition, installFakeSpeech, uninstallFakeSpeech } from './fakeSpeech'

const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

type Handler = (url: string, body: any) => Response
let handler: Handler
let calls: { url: string; body: any }[]

function defaultHandler(url: string): Response {
  if (url === '/api/conversations') return jsonRes({ conversation: { id: 'c1', noPushback: false }, question: 'Where did you grow up?' })
  if (url.endsWith('/answer')) return jsonRes({ reply: 'What was the street like?' })
  if (url.endsWith('/finish')) return jsonRes({ story: { id: 's1' } })
  return jsonRes({ ok: true })
}

beforeEach(() => {
  calls = []
  handler = defaultHandler
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    calls.push({ url, body })
    return handler(url, body)
  }))
})
afterEach(() => { vi.useRealTimers(); uninstallFakeSpeech() })

const renderPage = () => render(
  <MemoryRouter initialEntries={['/story']}>
    <Routes>
      <Route path="/story" element={<TellStory />} />
      <Route path="/stories/:id" element={<p>story page</p>} />
    </Routes>
  </MemoryRouter>,
)

describe('TellStory typing mode', () => {
  it('shows his answer and then the reply', async () => {
    renderPage()
    expect(await screen.findByText('Where did you grow up?')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Your answer'), 'Albany, on Elm Street.')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('Albany, on Elm Street.')).toBeInTheDocument()
    expect(await screen.findByText('What was the street like?')).toBeInTheDocument()
    expect(calls.find((c) => c.url === '/api/conversations/c1/answer')?.body).toEqual({ text: 'Albany, on Elm Street.' })
  })

  it('shows the resting message and still lets him finish', async () => {
    handler = (url) => (url.endsWith('/answer') ? jsonRes({ error: 'ai_resting' }, 503) : defaultHandler(url))
    renderPage()
    await screen.findByText('Where did you grow up?')
    await userEvent.type(screen.getByLabelText('Your answer'), 'Albany.')
    await userEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(await screen.findByText('The writing helper is resting until next month. Everything you write is still being saved.')).toBeInTheDocument()
    const done = screen.getByRole('button', { name: "I'm done for today" })
    expect(done).toBeEnabled()
    await userEvent.click(done)
    expect(await screen.findByText('story page')).toBeInTheDocument()
  })
})

describe('TellStory talk mode', () => {
  it('speaks the question before it starts listening', async () => {
    const { spoken } = installFakeSpeech()
    renderPage()
    await screen.findByText('Where did you grow up?')
    await userEvent.click(screen.getByRole('button', { name: 'Talk with me' }))
    expect(spoken).toEqual(['Where did you grow up?'])
    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    expect(FakeRecognition.latest().started).toBe(1)
  })

  it('sends after 4 seconds of silence following his words', async () => {
    installFakeSpeech()
    renderPage()
    await screen.findByText('Where did you grow up?')
    await userEvent.click(screen.getByRole('button', { name: 'Talk with me' }))
    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    vi.useFakeTimers({ shouldAdvanceTime: false })
    act(() => FakeRecognition.latest().emitFinal('In Albany'))
    await act(async () => { vi.advanceTimersByTime(3999) })
    expect(calls.some((c) => c.url.endsWith('/answer'))).toBe(false)
    await act(async () => { vi.advanceTimersByTime(1) })
    vi.useRealTimers()
    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    expect(calls.find((c) => c.url.endsWith('/answer'))?.body).toEqual({ text: 'In Albany' })
  })

  it('sends right away on "I\'m done talking"', async () => {
    installFakeSpeech()
    renderPage()
    await screen.findByText('Where did you grow up?')
    await userEvent.click(screen.getByRole('button', { name: 'Talk with me' }))
    await act(async () => { await new Promise((r) => setTimeout(r, 5)) })
    act(() => FakeRecognition.latest().emitFinal('By the river'))
    await userEvent.click(screen.getByRole('button', { name: "I'm done talking" }))
    expect(calls.find((c) => c.url.endsWith('/answer'))?.body).toEqual({ text: 'By the river' })
  })
})
