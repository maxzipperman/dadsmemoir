import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { Home } from '../../src/web/pages/Home'

describe('Home', () => {
  it('shows exactly the three main actions', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 })))
    render(<MemoryRouter><Home /></MemoryRouter>)
    const primary = screen.getAllByTestId('primary-action')
    expect(primary.map((b) => b.textContent)).toEqual(['Save an article', 'Tell a story', 'My book'])
  })
})
