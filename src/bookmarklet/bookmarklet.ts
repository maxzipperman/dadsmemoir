/** Runs on the page Dad is reading when he clicks "Save to My Book". Keep it small and dependency-free. */

export interface PagePayload {
  url: string
  title: string
  siteName: string
  selectionText: string
  pageText: string
  links: string[]
}

const MAX = 60000

const textOf = (el: Element | null): string => {
  if (!el) return ''
  const h = el as HTMLElement
  return String(h.innerText ?? h.textContent ?? '').replace(/[ \t]+\n/g, '\n').trim()
}

export function collectPage(doc: Document, win: Window): PagePayload {
  const sel = win.getSelection ? win.getSelection() : null
  const selectionText = sel ? String(sel).trim() : ''
  const range = sel && sel.rangeCount > 0 && selectionText ? sel.getRangeAt(0) : null
  let container: Element | null = null
  if (range) {
    let n: Node | null = range.commonAncestorContainer
    while (n && n.nodeType !== 1) n = n.parentNode
    container = n ? (n as Element).closest('[role="article"]') : null
  }
  const chosen = container || doc.querySelector('article') || doc.querySelector('main') || doc.body
  const anchors = Array.from((range && !container ? doc.body : chosen)?.querySelectorAll('a[href]') ?? []) as HTMLAnchorElement[]
  const links = anchors
    .filter((a) => !range || container || range.intersectsNode(a))
    .map((a) => a.href)
    .filter((h) => /^https?:/i.test(h))
    .slice(0, 20)
  const og = doc.querySelector('meta[property="og:site_name"]')
  return {
    url: win.location.href,
    title: doc.title || '',
    siteName: og ? og.getAttribute('content') || '' : '',
    selectionText: selectionText.slice(0, MAX),
    pageText: (selectionText || textOf(chosen)).slice(0, MAX),
    links,
  }
}

export function captureUrl(origin: string, p: PagePayload): string {
  const q = new URLSearchParams({ u: p.url, t: p.title.slice(0, 300), s: p.selectionText.slice(0, 1500) })
  return `${origin}/capture?${q.toString()}`
}

export function run(origin: string, doc: Document = document, win: Window = window): void {
  const payload = collectPage(doc, win)
  const popup = win.open(captureUrl(origin, payload), 'dadsbook', 'width=720,height=860')
  const onMessage = (e: MessageEvent) => {
    if (e.origin !== origin || !e.data || e.data.type !== 'dadsbook:ready') return
    ;(e.source as Window | null)?.postMessage({ type: 'dadsbook:page', payload }, origin)
  }
  win.addEventListener('message', onMessage)
  setTimeout(() => win.removeEventListener('message', onMessage), 10 * 60 * 1000)
  if (!popup) win.alert('Please allow pop-up windows for this page, then click Save to My Book again.')
}
