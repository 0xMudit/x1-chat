// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { renderMarkdown } from '@/lib/markdown'

function render(text: string) {
  const el = document.createElement('div')
  renderMarkdown(el, text)
  return el
}

function expectSafeDom(root: HTMLElement) {
  for (const node of Array.from(root.querySelectorAll('*'))) {
    expect(['SCRIPT', 'IMG', 'SVG', 'MATH', 'FORM', 'IFRAME', 'OBJECT', 'STYLE']).not.toContain(node.tagName)
    for (const attr of Array.from(node.attributes)) {
      expect(attr.name.toLowerCase().startsWith('on')).toBe(false)
      expect(attr.name.toLowerCase()).not.toBe('style')
    }
    const href = node.getAttribute('href')
    if (href !== null) {
      const normalized = href.replace(/[\u0000-\u0020\u007f]/g, '')
      expect(normalized).toMatch(/^(https?:\/\/|mailto:)/i)
      expect(['http:', 'https:', 'mailto:']).toContain((node as HTMLAnchorElement).protocol)
    }
  }
}

describe('renderMarkdown', () => {
  it('renders safe Markdown structure', () => {
    const el = render('**bold** and `code`')
    expect(el.querySelector('strong')?.textContent).toBe('bold')
    expect(el.querySelector('code')?.textContent).toBe('code')
    expectSafeDom(el)
  })

  it('renders raw HTML as inert text', () => {
    const el = render('hello <script>alert(1)</script> world')
    expect(el.querySelector('script')).toBeNull()
    expect(el.textContent).toContain('<script>alert(1)</script>')
    expectSafeDom(el)
  })

  it.each([
    ['mixed case javascript scheme', '[x](JaVaScRiPt:alert(1))'],
    ['tab in javascript scheme', '[x](java\tscript:alert(1))'],
    ['newline in javascript scheme', '[x](java\nscript:alert(1))'],
    ['entity encoded scheme characters', '<a href="java&#x09;script:alert(1)">x</a>'],
    ['data link', '[x](data:text/html,alert(1))'],
    ['data image', '![x](data:image/png;base64,AAAA)'],
    ['unquoted event handler', '<div onclick=alert(1)>x</div>'],
    ['quoted event handler', '<div onclick="alert(1)">x</div>'],
    ['svg', '<svg><script>alert(1)</script></svg>'],
    ['math', '<math><mtext>x</mtext></math>'],
    ['form', '<form action="https://evil.test"><input></form>'],
    ['iframe', '<iframe src="https://evil.test"></iframe>'],
    ['object', '<object data="https://evil.test"></object>'],
    ['style element', '<style>body{display:none}</style>'],
    ['malformed and nested tags', '<div><b><img src=x onerror=alert(1)>safe</div>'],
    ['HTML comment', '<!-- <img src=x onerror=alert(1)> -->safe'],
    ['Markdown link title', '[site](https://example.com "title" onclick="alert(1)")'],
  ])('keeps %s payload inert and safe', (_name, payload) => {
    const el = render(payload)
    expectSafeDom(el)
    expect(el.querySelector('img, svg, math, form, iframe, object, style, script')).toBeNull()
  })

  it.each([
    ['headings', '# Heading', 'h1', 'Heading'],
    ['unordered lists', '- one\n- two', 'ul > li', 'one'],
    ['ordered lists', '1. one\n2. two', 'ol > li', 'one'],
    ['tables', '| A | B |\n| - | - |\n| x | y |', 'table tbody td', 'x'],
    ['blockquotes', '> quoted', 'blockquote', 'quoted'],
  ])('preserves allowed %s structure', (_name, markdown, selector, text) => {
    const el = render(markdown)
    expect(el.querySelector(selector)?.textContent).toContain(text)
    expectSafeDom(el)
  })

  it('preserves ol start', () => {
    const el = render('4. fourth\n5. fifth')
    expect(el.querySelector('ol')?.getAttribute('start')).toBe('4')
    expect(el.querySelectorAll('ol > li')).toHaveLength(2)
    expectSafeDom(el)
  })

  it('renders code fences and the generated copy button', () => {
    const el = render('```js\nconst x = 1\n```')
    expect(el.querySelector('.code-block-wrap > pre > code')?.textContent).toBe('const x = 1\n')
    const button = el.querySelector('.code-copy-btn')
    expect(button?.tagName).toBe('BUTTON')
    expect(button?.getAttribute('type')).toBe('button')
    expect(button?.getAttribute('aria-label')).toBe('Copy code')
    expectSafeDom(el)
  })

  it.each(['mailto:person@example.com', 'https://example.com'])('allows safe link %s with safe target and rel', href => {
    const el = render(`[site](${href})`)
    const link = el.querySelector('a')
    expect(link?.getAttribute('href')).toBe(href)
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toBe('noopener noreferrer')
    expectSafeDom(el)
  })

  it('removes disallowed attributes while retaining allowed link structure', () => {
    const el = render('[site](https://example.com "gone")')
    const link = el.querySelector('a')
    expect(link?.textContent).toBe('site')
    expect(link?.getAttribute('href')).toBe('https://example.com')
    expect(Array.from(link?.attributes ?? []).map(attr => attr.name).sort()).toEqual(['href', 'rel', 'target'])
    expectSafeDom(el)
  })
})
