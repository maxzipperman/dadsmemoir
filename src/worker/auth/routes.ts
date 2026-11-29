import { Hono } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import type { AppBindings } from '../env'
import { issueCode, RateLimitedError, verifyCode } from './codes'
import { createSession, deleteSession, SESSION_TTL_S, validateSession } from './sessions'

export const authRoutes = new Hono<AppBindings>()

const emailText = (code: string) =>
  `Here is your code to open your book: ${code}\n\nType it into the page that asked for it. It works for 15 minutes.`

const emailHtml = (code: string) =>
  `<div style="font-family:Georgia,serif;font-size:20px;line-height:1.5;color:#1b1b1b">
<p>Here is your code to open your book:</p>
<p style="font-size:36px;letter-spacing:6px"><strong>${code}</strong></p>
<p>Type it into the page that asked for it. It works for 15 minutes.</p></div>`

authRoutes.post('/auth/send-code', async (c) => {
  let code: string
  try {
    code = await issueCode(c.env.DB, new Date(), c.req.header('CF-Connecting-IP') ?? null)
  } catch (e) {
    if (e instanceof RateLimitedError) return c.json({ error: 'too_many' }, 429)
    throw e
  }
  await c.env.EMAIL.send({
    from: { email: c.env.MAIL_FROM, name: 'Your Book' },
    to: c.env.OWNER_EMAIL,
    subject: `Your sign-in code: ${code}`,
    text: emailText(code),
    html: emailHtml(code),
  })
  return c.json({ ok: true })
})

authRoutes.post('/auth/verify', async (c) => {
  const body = await c.req.json<{ code?: string }>().catch(() => ({}) as { code?: string })
  if (!body.code || !(await verifyCode(c.env.DB, body.code))) return c.json({ error: 'wrong_code' }, 401)
  const token = await createSession(c.env.DB)
  setCookie(c, 'session', token, { httpOnly: true, secure: true, sameSite: 'Lax', path: '/', maxAge: SESSION_TTL_S })
  return c.json({ ok: true })
})

authRoutes.post('/auth/sign-out', async (c) => {
  const token = getCookie(c, 'session')
  if (token) await deleteSession(c.env.DB, token)
  deleteCookie(c, 'session', { path: '/' })
  return c.json({ ok: true })
})

authRoutes.get('/me', async (c) => {
  const token = getCookie(c, 'session')
  return c.json({ signedIn: !!token && (await validateSession(c.env.DB, token)) })
})
