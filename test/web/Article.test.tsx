import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { ArticlePage } from '../../src/web/pages/Article'

const jsonRes = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

describe('Article page', () => {
  let calls: { url: string; method: string; body?: any }[]
  beforeEach(() => {
    calls = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? 'GET'
      calls.push({ url, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      if (method === 'POST') return jsonRes({ comment: { id: 'c3', articleId: 'a1', text: 'a new thought', createdAt: '2026-12-03', updatedAt: '2026-12-03' } })
      return jsonRes({
        article: { id: 'a1', title: 'Mill closes', url: 'https://n.com/a', siteName: 'News', summary: 'The mill closed.', bodyText: 'Body', postText: null, sharedBy: null, createdAt: '2026-12-01' },
        comments: [
          { id: 'c1', articleId: 'a1', text: 'older thought', createdAt: '2026-12-01', updatedAt: '2026-12-01' },
          { id: 'c2', articleId: 'a1', text: 'newer thought', createdAt: '2026-12-02', updatedAt: '2026-12-02' },
        ],
        themes: [],
      })
    }))
  })

  const renderPage = () => render(
    <MemoryRouter initialEntries={['/articles/a1']}>
      <Routes><Route path="/articles/:id" element={<ArticlePage />} /></Routes>
    </MemoryRouter>,
  )

  it('shows comments oldest first', async () => {
    renderPage()
    const boxes = await screen.findAllByLabelText(/^Your thought from/)
    expect(boxes.map((b) => (b as HTMLTextAreaElement).value)).toEqual(['older thought', 'newer thought'])
  })

  it('adds a thought and clears the box', async () => {
    renderPage()
    const box = await screen.findByLabelText('Add a thought')
    await userEvent.type(box, 'a new thought')
    await userEvent.click(screen.getByRole('button', { name: 'Save thought' }))
    expect(calls.find((c) => c.method === 'POST')).toMatchObject({ url: '/api/articles/a1/comments', body: { text: 'a new thought' } })
    expect(await screen.findByLabelText('Add a thought')).toHaveValue('')
    expect((await screen.findAllByLabelText(/^Your thought from/))).toHaveLength(3)
  })
})
