import { parseHTML } from 'linkedom'
import { Readability } from '@mozilla/readability'

export const MAX_BODY = 60000

/** Test hook for outbound page fetches. */
export const fetchDeps: { fetch: typeof fetch } = { fetch: (...a) => fetch(...a) }

const TRACKING = /^(utm_|fbclid$|gclid$|mc_|__)/i

export function normalizeUrlKey(url: string): string {
  try {
    const u = new URL(url)
    const host = u.hostname.toLowerCase().replace(/^www\./, '')
    const params = [...u.searchParams.entries()].filter(([k]) => !TRACKING.test(k))
    const qs = params.length ? '?' + params.map(([k, v]) => `${k}=${v}`).join('&') : ''
    const path = u.pathname.replace(/\/+$/, '')
    return `${host}${path}${qs}`
  } catch {
    return url.trim().toLowerCase()
  }
}

const isFacebookHost = (h: string) => /(^|\.)facebook\.com$/i.test(h) || /(^|\.)fb\.com$/i.test(h)

export function isFacebookUrl(url: string): boolean {
  try { return isFacebookHost(new URL(url).hostname) } catch { return false }
}

/** Unwraps l.facebook.com redirect links; returns null for links inside Facebook. */
export function decodeFacebookLink(href: string): string | null {
  let u: URL
  try { u = new URL(href) } catch { return null }
  const h = u.hostname.toLowerCase()
  if ((h === 'l.facebook.com' || h === 'lm.facebook.com') && u.pathname.startsWith('/l.php')) {
    const target = u.searchParams.get('u')
    return target && /^https?:\/\//.test(target) ? target : null
  }
  if (isFacebookHost(h) || h.endsWith('fbcdn.net')) return null
  return /^https?:$/.test(u.protocol) ? u.toString() : null
}

export function capText(s: string, max = MAX_BODY): string {
  return s.length > max ? s.slice(0, max) : s
}

export function sharedByFromTitle(title: string): string | null {
  let t = title.replace(/^\(\d+\)\s*/, '').replace(/\s*[|\-–]\s*Facebook\s*$/i, '').trim()
  t = t.split(/\s+[-–|:]\s+/)[0]?.trim() ?? ''
  if (!t || /^facebook$/i.test(t) || t.length > 60) return null
  return t
}

export function extractReadable(html: string, url: string): { title: string; siteName: string; text: string } {
  const { document } = parseHTML(html)
  const fallbackTitle = document.querySelector('title')?.textContent?.trim() ?? ''
  const siteName =
    document.querySelector('meta[property="og:site_name"]')?.getAttribute('content')?.trim() ||
    (() => { try { return new URL(url).hostname.replace(/^www\./, '') } catch { return '' } })()
  try {
    const article = new Readability(document as unknown as Document).parse()
    if (article?.textContent?.trim()) {
      return {
        title: (article.title || fallbackTitle).trim(),
        siteName: (article.siteName || siteName).trim(),
        text: capText(article.textContent.replace(/\n{3,}/g, '\n\n').trim()),
      }
    }
  } catch {
    /* fall through */
  }
  const body = document.querySelector('body')?.textContent ?? ''
  return { title: fallbackTitle, siteName, text: capText(body.replace(/\s+\n/g, '\n').trim()) }
}

export async function fetchReadable(url: string): Promise<{ title: string; siteName: string; text: string } | null> {
  try {
    const res = await fetchDeps.fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (compatible; DadsBook/1.0)', Accept: 'text/html' },
      redirect: 'follow',
      signal: AbortSignal.timeout(5000),
    })
    if (!res.ok) return null
    const html = (await res.text()).slice(0, 2_000_000)
    return extractReadable(html, url)
  } catch {
    return null
  }
}
