import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { SaveArticle } from '../../src/web/pages/SaveArticle'
import { BOOKMARKLET_HREF } from '../../src/web/generated/bookmarklet'

describe('Save to My Book button', () => {
  it('carries the real bookmarklet code, not a blocked placeholder', () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}')))
    render(<MemoryRouter><SaveArticle /></MemoryRouter>)
    const href = screen.getByRole('link', { name: 'Save to My Book' }).getAttribute('href') ?? ''
    expect(href).toBe(BOOKMARKLET_HREF)
    expect(decodeURIComponent(href)).not.toContain('React has blocked')
  })
})
