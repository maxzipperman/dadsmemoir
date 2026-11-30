import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { SignIn } from '../../src/web/pages/SignIn'

describe('SignIn', () => {
  it('sends a code, then accepts a pasted code with spaces', async () => {
    const calls: { url: string; body?: string }[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: init?.body as string })
      if (url === '/api/auth/people') return new Response(JSON.stringify({ people: ['Don', 'Max'] }), { status: 200, headers: { 'Content-Type': 'application/json' } })
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers: { 'Content-Type': 'application/json' } })
    }))
    const onSignedIn = vi.fn()
    render(<SignIn onSignedIn={onSignedIn} />)
    expect(screen.getAllByRole('button')).toHaveLength(1)
    const who = await screen.findByLabelText('Who are you?')
    expect([...(who as unknown as HTMLSelectElement).options].map((o) => o.text)).toEqual(['Don', 'Max'])
    await userEvent.selectOptions(who, 'Max')
    await userEvent.click(screen.getByRole('button', { name: 'Email me a code' }))
    const input = await screen.findByLabelText(/code/i)
    await userEvent.click(input)
    await userEvent.paste('123 456')
    expect(input).toHaveValue('123456')
    await userEvent.click(screen.getByRole('button', { name: 'Open my book' }))
    expect(calls.map((c) => c.url)).toEqual(['/api/auth/people', '/api/auth/send-code', '/api/auth/verify'])
    expect(JSON.parse(calls[1].body!)).toEqual({ person: 'Max' })
    expect(JSON.parse(calls[2].body!)).toEqual({ code: '123456' })
    expect(onSignedIn).toHaveBeenCalled()
  })
})
