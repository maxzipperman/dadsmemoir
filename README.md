# Dad's Book

A private website where Dad saves articles with his thoughts, tells his life story to a
gentle AI interviewer, and sees his views gathered into material for his book.

Runs on Cloudflare Workers (React front end, Hono API, D1 database, Claude API).
See `SETUP.md` for deploying, and `docs/superpowers/specs/` for the design.

```bash
npm install
npm test          # worker + page tests
npm run e2e       # browser test of the Save to My Book button
npm run dev
```

What's where:

- `src/worker/` — the API: sign-in (`auth/`), data (`db/`), the Claude helper (`ai/`), and routes (`routes/`).
  All AI instructions live in `src/worker/ai/instructions.ts`.
- `src/web/` — the pages Dad sees. `src/bookmarklet/` — the Save to My Book button.
- `migrations/` — the database schema and the memoir prompt library.
