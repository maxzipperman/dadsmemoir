import { Hono } from 'hono'
import type { AppBindings } from './env'
import { requireSession } from './auth/middleware'
import { authRoutes } from './auth/routes'
import { articleRoutes } from './routes/articles'
import { accountRoutes } from './routes/account'
import { conversationRoutes } from './routes/conversations'
import { storyRoutes } from './routes/stories'
import { bookRoutes } from './routes/book'

export const app = new Hono<AppBindings>()

app.get('/api/health', (c) => c.json({ ok: true }))
app.use('/api/*', requireSession)
app.route('/api', authRoutes)
app.route('/api', articleRoutes)
app.route('/api', accountRoutes)
app.route('/api', conversationRoutes)
app.route('/api', storyRoutes)
app.route('/api', bookRoutes)

app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

export default app
