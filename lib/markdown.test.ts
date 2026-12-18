// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { renderMarkdown } from '@/lib/markdown'

function render(text: string) {
  const el = document.createElement('div')
  renderMarkdown(el, text)
  return el
}

describe('renderMarkdown', () => {
  it('renders safe Markdown', () => {
    const el = render('**bold** and `code`')
    expect(el.querySelector('strong')?.textContent).toBe('bold')
    expect(el.querySelector('code')?.textContent).toBe('code')
  })

  it('removes script tags', () => {
    const el = render('hello <script>alert(1)</script> world')
    expect(el.querySelector('script')).toBeNull()
    // Raw HTML is escaped into inert text, never parsed as an element
    expect(el.querySelector('script')).toBeNull()
    expect(el.innerHTML).not.toContain('<script')
  })

  it('removes event handler attributes and dangerous tags', () => {
    for (const payload of [
      '<img src=x onerror=alert(1)>',
      '<svg onload=alert(1)>',
      '<iframe src="https://evil.test"></iframe>',
      '<div onclick="alert(1)">click</div>',
    ]) {
      const el = render(payload)
      expect(el.querySelector('img, svg, iframe')).toBeNull()
      for (const node of Array.from(el.querySelectorAll('*'))) {
        for (const attr of Array.from(node.attributes)) {
          expect(attr.name.toLowerCase().startsWith('on')).toBe(false)
        }
      }
    }
  })

  it('blocks javascript: links', () => {
    const el = render('[click](javascript:alert(1))')
    const link = el.querySelector('a')
    expect(link?.getAttribute('href') ?? '').not.toMatch(/javascript:/i)
  })

  it('allows https links with safe rel and target', () => {
    const el = render('[site](https://example.com)')
    const link = el.querySelector('a')
    expect(link?.getAttribute('href')).toBe('https://example.com')
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('does not render raw HTML images or data URLs as elements', () => {
    const el = render('[img](data:image/png;base64,AAAA)')
    expect(el.querySelector('img')).toBeNull()
  })
})
