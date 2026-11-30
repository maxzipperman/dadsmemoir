import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { StoryPage } from '../../src/web/pages/Story'

describe('Story page', () => {
  it('shows the review note when the helper may have added something', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      story: { id: 's1', title: 'Elm Street', text: 'We lived on Elm Street.', status: 'draft', needsReview: true, createdAt: '2026-12-01', updatedAt: '2026-12-01', conversationId: 'c1' },
      transcript: [{ role: 'partner', text: 'Where?' }, { role: 'him', text: 'Elm Street' }],
    }), { status: 200, headers: { 'Content-Type': 'application/json' } })))
    render(<MemoryRouter initialEntries={['/stories/s1']}><Routes><Route path="/stories/:id" element={<StoryPage />} /></Routes></MemoryRouter>)
    expect(await screen.findByText("The helper may have added something you didn't say. Please read this one closely.")).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'This is finished' })).toBeInTheDocument()
  })
})
