import { Hono } from 'hono'
import type { AppBindings } from './env'
import { requireSession } from './auth/middleware'
import { authRoutes } from './auth/routes'

export const app = new Hono<AppBindings>()

app.get('/api/health', (c) => c.json({ ok: true }))
app.use('/api/*', requireSession)
app.route('/api', authRoutes)

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

export default app
