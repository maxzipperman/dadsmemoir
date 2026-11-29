import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { ThemePage } from '../../src/web/pages/Theme'

describe('Theme page', () => {
  it('links each paragraph to where it came from', async () => {
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(JSON.stringify(url === '/api/themes' ? { themes: [] } : {
      theme: { id: 't1', name: 'Work' },
      items: [],
      synthesis: { id: 'y1', themeId: 't1', version: 1, createdAt: '2026-12-01', body: { paragraphs: [{ text: 'I believe unions mattered.', sources: ['comment:c1', 'story:s1'] }] } },
      versions: [{ version: 1, createdAt: '2026-12-01' }],
      sources: {
        'comment:c1': { href: '/articles/a1', title: 'Plant closes' },
        'story:s1': { href: '/stories/s1', title: 'The plant' },
      },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
    render(<MemoryRouter initialEntries={['/book/themes/t1']}><Routes><Route path="/book/themes/:id" element={<ThemePage />} /></Routes></MemoryRouter>)
    expect(await screen.findByText('I believe unions mattered.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Plant closes' })).toHaveAttribute('href', '/articles/a1')
    expect(screen.getByRole('link', { name: 'The plant' })).toHaveAttribute('href', '/stories/s1')
  })
})
