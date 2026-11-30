import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { Capture } from '../../src/web/pages/Capture'

const jsonRes = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('Capture', () => {
  let posted: any[] = []
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    posted = []
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init?: RequestInit) => {
      posted.push(JSON.parse(String(init?.body ?? '{}')))
      return jsonRes({ article: { id: 'a1', title: 'T' }, duplicate: false })
    }))
    ;(window as any).close = vi.fn()
  })
  afterEach(() => { vi.useRealTimers(); (window as any).opener = null })

  const renderAt = (qs: string) => render(<MemoryRouter initialEntries={[`/capture${qs}`]}><Capture /></MemoryRouter>)

  it('falls back to the query string when the page data never arrives', async () => {
    renderAt('?u=https%3A%2F%2Fnews.com%2Fa&t=Plant%20closing')
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(await screen.findByText('Plant closing')).toBeInTheDocument()
    await act(async () => { screen.getByRole('button', { name: 'Save' }).click() })
    expect(posted[0].url).toBe('https://news.com/a')
    expect(await screen.findByText('Saved to your book.')).toBeInTheDocument()
  })

  it('ignores messages that do not come from the page that opened it', async () => {
    const opener = { postMessage: vi.fn() }
    ;(window as any).opener = opener
    renderAt('?u=https%3A%2F%2Fnews.com%2Fb&t=Real%20title')
    expect(opener.postMessage).toHaveBeenCalledWith({ type: 'dadsbook:ready' }, '*')
    act(() => {
      window.dispatchEvent(new MessageEvent('message', { data: { type: 'dadsbook:page', payload: { url: 'https://evil.com', title: 'Fake title' } }, source: window }))
    })
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(await screen.findByText('Real title')).toBeInTheDocument()
    expect(screen.queryByText('Fake title')).toBeNull()
  })

  it('says so when the article was saved before', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => jsonRes({ article: { id: 'a1', title: 'T' }, duplicate: true })))
    renderAt('?u=https%3A%2F%2Fnews.com%2Fc&t=Again')
    await act(async () => { vi.advanceTimersByTime(3000) })
    await screen.findByText('Again')
    await act(async () => { screen.getByRole('button', { name: 'Save' }).click() })
    expect(await screen.findByText('You saved this one before. I added your new thoughts to it.')).toBeInTheDocument()
  })
})
