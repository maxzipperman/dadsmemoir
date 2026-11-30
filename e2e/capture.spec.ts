import { expect, test } from '@playwright/test'
import { buildBookmarkletCode } from '../scripts/build-bookmarklet.mjs'

const ORIGIN = 'http://localhost:5173'

test('Save to My Book works from a page with a strict content security policy', async ({ page, context }) => {
  let captured: any = null
  await context.route(`${ORIGIN}/api/me`, (r) => r.fulfill({ json: { signedIn: true } }))
  await context.route(`${ORIGIN}/api/articles/capture`, async (r) => {
    captured = r.request().postDataJSON()
    await r.fulfill({ json: { article: { id: 'a1', title: captured.title }, duplicate: false } })
  })
  await context.route('http://news.test/**', (r) =>
    r.fulfill({
      contentType: 'text/html',
      headers: { 'Content-Security-Policy': "default-src 'none'; connect-src 'none'; style-src 'unsafe-inline'" },
      body: `<html><head><title>Mill town votes on the union</title></head>
        <body><article><h1>Mill town votes on the union</h1><p>Workers at the old mill voted on Tuesday.</p></article></body></html>`,
    }),
  )

  await page.goto('http://news.test/story')
  const code = await buildBookmarkletCode(ORIGIN)
  const popupPromise = context.waitForEvent('page')
  await page.evaluate(code)
  const popup = await popupPromise
  await expect(popup.getByRole('heading', { name: 'Mill town votes on the union' })).toBeVisible()
  await popup.getByLabel('What do you think about this?').fill('My father worked at a mill like that.')
  await popup.getByRole('button', { name: 'Save' }).click()
  await expect(popup.getByText('Saved to your book.')).toBeVisible()
  expect(captured.url).toBe('http://news.test/story')
  expect(captured.pageText).toContain('Workers at the old mill voted')
  expect(captured.reaction).toBe('My father worked at a mill like that.')
})
