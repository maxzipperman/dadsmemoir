import { env } from 'cloudflare:test'
import { beforeEach, describe, expect, it } from 'vitest'
import { call, fakeEmail, json } from './helpers'
import { issueCode, verifyCode } from '../../src/worker/auth/codes'

const codeFrom = (subject: string) => subject.match(/\d{6}/)![0]

describe('auth', () => {
  beforeEach(async () => { await env.DB.prepare('DELETE FROM login_codes').run() })

  it('send-code emails a 6-digit code to OWNER_EMAIL', async () => {
    const mail = fakeEmail()
    const res = await call('/api/auth/send-code', { method: 'POST' }, { EMAIL: mail.binding })
    expect(res.status).toBe(200)
    expect(mail.sent).toHaveLength(1)
    expect(mail.sent[0].to).toBe('owner@example.com')
    expect(mail.sent[0].subject).toMatch(/\d{6}/)
    expect(mail.sent[0].text).toContain(codeFrom(mail.sent[0].subject))
    expect(mail.sent[0].html).toBeTruthy()
  })

  it('verify with the right code sets a year-long session cookie', async () => {
    const mail = fakeEmail()
    await call('/api/auth/send-code', { method: 'POST' }, { EMAIL: mail.binding })
    const res = await call('/api/auth/verify', json({ code: codeFrom(mail.sent[0].subject) }))
    expect(res.status).toBe(200)
    const cookie = res.headers.get('Set-Cookie')!
    expect(cookie).toMatch(/session=/)
    expect(cookie).toMatch(/Max-Age=31536000/)
    expect(cookie).toMatch(/HttpOnly/)
    const me = await call('/api/me', { headers: { Cookie: cookie.split(';')[0] } })
    expect(await me.json()).toEqual({ signedIn: true })
  })

  it('locks the code after 5 wrong attempts', async () => {
    const mail = fakeEmail()
    await call('/api/auth/send-code', { method: 'POST' }, { EMAIL: mail.binding })
    const right = codeFrom(mail.sent[0].subject)
    const wrong = right === '000000' ? '111111' : '000000'
    for (let i = 0; i < 5; i++) expect((await call('/api/auth/verify', json({ code: wrong }))).status).toBe(401)
    expect((await call('/api/auth/verify', json({ code: right }))).status).toBe(401)
  })

  it('rejects an expired code', async () => {
    const past = new Date(Date.now() - 16 * 60 * 1000)
    const code = await issueCode(env.DB, past)
    expect(await verifyCode(env.DB, code, new Date())).toBe(false)
  })

  it('lists only names (never email addresses) for the sign-in dropdown', async () => {
    const res = await call('/api/auth/people')
    expect(await res.json()).toEqual({ people: ['Don', 'Max'] })
  })

  it('sends the code to the person chosen in the dropdown', async () => {
    const mail = fakeEmail()
    const res = await call('/api/auth/send-code', json({ person: 'Max' }), { EMAIL: mail.binding })
    expect(res.status).toBe(200)
    expect(mail.sent[0].to).toBe('helper@example.com')
  })

  it('refuses a name that is not on the list', async () => {
    const mail = fakeEmail()
    const res = await call('/api/auth/send-code', json({ person: 'Stranger' }), { EMAIL: mail.binding })
    expect(res.status).toBe(400)
    expect(mail.sent).toHaveLength(0)
  })

  it('falls back to OWNER_EMAIL when no list is set', async () => {
    const mail = fakeEmail()
    await call('/api/auth/send-code', { method: 'POST' }, { EMAIL: mail.binding, SIGNIN_PEOPLE: '' })
    expect(mail.sent[0].to).toBe('owner@example.com')
  })

  it('protects API routes without a session', async () => {
    const res = await call('/api/articles')
    expect(res.status).toBe(401)
    expect(await res.json()).toEqual({ error: 'signed_out' })
    expect(await (await call('/api/me')).json()).toEqual({ signedIn: false })
  })

  it('limits code emails to 10 per hour in total', async () => {
    const mail = fakeEmail()
    for (let i = 0; i < 10; i++) expect((await call('/api/auth/send-code', { method: 'POST' }, { EMAIL: mail.binding })).status).toBe(200)
    expect((await call('/api/auth/send-code', { method: 'POST' }, { EMAIL: mail.binding })).status).toBe(429)
  })
})
