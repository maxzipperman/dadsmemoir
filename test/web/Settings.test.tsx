import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { Settings } from '../../src/web/pages/Settings'

describe('Settings', () => {
  it('brings back a removed article and shows helper spending', async () => {
    const calls: { url: string; body?: any }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      const body = url === '/api/removed'
        ? { items: [{ kind: 'article', id: 'a1', title: 'Plant closes', deletedAt: '2026-12-01T00:00:00Z' }] }
        : url === '/api/usage' ? { spentUsd: 4.2, budgetUsd: 20 } : { ok: true }
      return new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }))
    render(<MemoryRouter><Settings /></MemoryRouter>)
    expect(await screen.findByText('Writing helper this month: $4 of $20 used')).toBeInTheDocument()
    await userEvent.click(await screen.findByRole('button', { name: 'Bring it back' }))
    expect(calls.find((c) => c.url === '/api/restore')?.body).toEqual({ kind: 'article', id: 'a1' })
    expect(screen.queryByText('Plant closes')).toBeNull()
  })
})
