import { Hono } from 'hono'
import type { AppBindings } from './env'

export const app = new Hono<AppBindings>()

app.get('/api/health', (c) => c.json({ ok: true }))

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

export default app
