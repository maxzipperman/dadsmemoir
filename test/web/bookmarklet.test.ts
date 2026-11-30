import { describe, expect, it } from 'vitest'
import { collectPage, captureUrl } from '../../src/bookmarklet/bookmarklet'

function select(node: Node) {
  const range = document.createRange()
  range.selectNodeContents(node)
  const sel = window.getSelection()!
  sel.removeAllRanges()
  sel.addRange(range)
}

describe('collectPage', () => {
  it('uses the selection and the links inside the surrounding post', () => {
    document.title = 'Jim | Facebook'
    document.body.innerHTML = `
      <div role="article" id="post">
        <p id="txt">Look at this story about the plant</p>
        <a href="https://l.facebook.com/l.php?u=https%3A%2F%2Fnews.com%2Fa">news</a>
      </div>
      <div role="article"><a href="https://other.com/x">other</a></div>`
    select(document.getElementById('txt')!)
    const p = collectPage(document, window)
    expect(p.selectionText).toBe('Look at this story about the plant')
    expect(p.links).toEqual(['https://l.facebook.com/l.php?u=https%3A%2F%2Fnews.com%2Fa'])
    expect(p.title).toBe('Jim | Facebook')
  })

  it('caps page text at 60,000 characters when nothing is selected', () => {
    window.getSelection()!.removeAllRanges()
    document.body.innerHTML = `<main>${'word '.repeat(30000)}</main>`
    const p = collectPage(document, window)
    expect(p.selectionText).toBe('')
    expect(p.pageText.length).toBe(60000)
  })

  it('builds a capture URL with the title and url in the query string', () => {
    const u = new URL(captureUrl('https://book.example', { url: 'https://n.com/a?b=1', title: 'Hello & bye', siteName: '', selectionText: 'sel', pageText: '', links: [] }))
    expect(u.origin + u.pathname).toBe('https://book.example/capture')
    expect(u.searchParams.get('u')).toBe('https://n.com/a?b=1')
    expect(u.searchParams.get('t')).toBe('Hello & bye')
    expect(u.searchParams.get('s')).toBe('sel')
  })
})
