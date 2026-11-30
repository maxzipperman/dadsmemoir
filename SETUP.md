# Setting up Dad's Book

> **Current status (set up 30 Nov 2026):** live at https://donzipp.com. Cloudflare rebuilds and redeploys
> automatically on every push to `main` (Workers Builds, trigger "Deploy main"). The D1 database
> `dads-book` exists with all migrations applied, email sending is enabled for donzipp.com, and the model,
> price and `OWNER_EMAIL` secrets are set. `SIGNIN_PEOPLE` lists who can sign in (the "Who are you?"
> dropdown) as JSON: `[{"name":"Don","email":"…"},{"name":"Max","email":"…"}]`. Still to add: `ANTHROPIC_API_KEY` (Workers → dads-book →
> Settings → Variables and Secrets → Add → Secret). When handing it to Dad, change `OWNER_EMAIL` to his
> address the same way. The steps below are the from-scratch version.

This is for Max. Dad never needs to see any of this.

The site runs on Cloudflare (a Worker that serves the pages and the API, plus a D1 database) and uses the
Claude API for the writing helper. Everything below is done once.

## What you need

- The domain **donzipp.com**, already on your Cloudflare account. The site lives at `https://donzipp.com`
  and sign-in emails come from `book@donzipp.com`.
- An **Anthropic API key** from <https://console.anthropic.com>. This is separate from your Claude Team plan.
- Your dad's email address — the one he can open on his laptop.
- Node.js 22 on your own computer.

## 1. Install and check

```bash
npm install
npm test
```

## 2. Create the database

```bash
npx wrangler login
npx wrangler d1 create dads-book
```

Copy the `database_id` it prints into `wrangler.jsonc` (replace the zeros), then load the tables and the
memoir prompts:

```bash
npx wrangler d1 migrations apply dads-book --remote
```

D1 keeps 30 days of automatic point-in-time history ("Time Travel"), so the database is backed up without
doing anything. To roll back: `npx wrangler d1 time-travel restore dads-book --timestamp=<when>`.

## 3. Turn on email sending

```bash
npx wrangler email sending enable donzipp.com
```

`MAIL_FROM` is already set to `book@donzipp.com` in `wrangler.jsonc`.

## 4. Store the secrets

Each command asks you to paste a value. None of these are stored in the code.

```bash
npx wrangler secret put ANTHROPIC_API_KEY
npx wrangler secret put OWNER_EMAIL
npx wrangler secret put MODEL_LARGE
npx wrangler secret put MODEL_SMALL
npx wrangler secret put PRICE_LARGE_IN
npx wrangler secret put PRICE_LARGE_OUT
npx wrangler secret put PRICE_SMALL_IN
npx wrangler secret put PRICE_SMALL_OUT
```

- `OWNER_EMAIL` is Dad's email address. Codes are only ever sent there.
- `MODEL_LARGE` is used for the conversation, stories, write-ups and chapters; `MODEL_SMALL` for quick
  background jobs (summaries, filing things under topics). Use current model IDs from
  <https://platform.claude.com/docs/en/about-claude/models/overview>.
- The four `PRICE_*` values are dollars per million tokens for those two models, from Anthropic's pricing
  page. The site uses them to keep a running total and stop at the monthly budget.

## 5. Set the safety nets for cost

- The site stops using the AI helper once it has spent `MONTHLY_BUDGET_USD` (set to `20` in
  `wrangler.jsonc`) in a calendar month. Saving and writing keep working; the helper says it is
  resting until next month.
- As a second safety net, set a **monthly spend limit of $20** on the API key's workspace in the
  Anthropic Console.

To estimate the cost before launch:

```bash
PRICE_LARGE_IN=… PRICE_LARGE_OUT=… PRICE_SMALL_IN=… PRICE_SMALL_OUT=… node --experimental-strip-types scripts/estimate-cost.ts
```

Add `--live` (with `ANTHROPIC_API_KEY`, `MODEL_LARGE` and `MODEL_SMALL` set) to send one heavy day of real
requests (a few cents) and measure actual usage.

## 6. Deploy

```bash
npm run deploy
```

This builds the Save to My Book button for `https://donzipp.com` and attaches the site to that address
automatically (the `routes` entry in `wrangler.jsonc`). If anything else is already using `donzipp.com` in
Cloudflare (for example a parking page), remove it first.

## 7. Set up Dad's laptop (Mac, Chrome)

1. Open `https://donzipp.com` in Chrome. Click **Email me a code**, open his email, type the code. He
   stays signed in on that computer for a year, and the year renews whenever he uses it.
2. Put the site in his Dock: Chrome menu (⋮) → Cast, save, and share → **Install page as app** (or
   **Create shortcut**, ticking "Open as window").
3. Show the bookmarks bar (⌘ Shift B), go to **Save an article → Set up the Save button**, and drag the green
   **Save to My Book** button onto the bar.
4. Click **Talk** once and choose **Allow** when Chrome asks to use the microphone.
5. Try it together: save a news article, save a Facebook post (clicking the post's date first opens just
   that post), and tell one short story.

## 8. Clean up the old setup

- The old Vercel projects connected to this repository (`dadsmemoir`, `donsmemoir`, `dz`) can be
  disconnected; they still build previews of every push.
- The old Supabase project is no longer used.

## Day to day

- **He's locked out:** he can always ask for a new code himself on the sign-in page.
- **Something was deleted by mistake:** Settings → Recently removed → Bring it back.
- **Spending:** Settings shows "Writing helper this month: $X of $20 used".
- **Local development:** `npm run db:migrate:local`, then `npm run dev`. Put local secrets in `.dev.vars`
  (not committed). With the sending binding, local sign-in emails are simulated and the code shows in the
  terminal.
