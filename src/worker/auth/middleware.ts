import { getCookie } from 'hono/cookie'
import { createMiddleware } from 'hono/factory'
import type { AppBindings } from '../env'
import { validateSession } from './sessions'

const OPEN_PATHS = ['/api/health', '/api/me']

export const requireSession = createMiddleware<AppBindings>(async (c, next) => {
  const path = c.req.path
  if (OPEN_PATHS.includes(path) || path.startsWith('/api/auth/')) return next()
  const token = getCookie(c, 'session')
  if (!token || !(await validateSession(c.env.DB, token))) return c.json({ error: 'signed_out' }, 401)
  return next()
})
