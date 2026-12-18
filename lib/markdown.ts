import { marked, type Renderer } from 'marked'
// @ts-ignore - katex contrib auto-render has no resolvable types under bundler resolution
import renderMathInElement from 'katex/contrib/auto-render'

const ALLOWED = new Set('P H1 H2 H3 H4 H5 H6 UL OL LI STRONG B EM I DEL S BLOCKQUOTE PRE CODE HR BR TABLE THEAD TBODY TR TH TD A SPAN'.split(' '))

function escapeText(s: string) {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
}

function stripXSS(html: string): string {
  // Remove javascript: and data: URIs
  return html.replace(/javascript:/gi, 'JAVASCRIPT:').replace(/data:/gi, 'DATA:')
    // Remove event handlers
    .replace(/\s+on[A-Za-z]+\s*=\s*["'][^"']*["']/g, '')
    // Remove protocol relative URLs that could be malicious
    .replace(/\b(href|src|action)\s*=\s*["'][^"']*\.(js|php)\b/gi, '$1=""')
    // Keep only safe attributes
    .replace(/\s+(?!href=")\w+(?=[^>]*>)/g, '')
}

const renderer = new marked.Renderer() as Renderer & { html: (html: string) => string; image: (_href: string, _title: string | null, text: string) => string }
renderer.html = (html: string) => escapeText(stripXSS(html))
renderer.image = (_href, _title, text) => escapeText(text || '[image]')

marked.setOptions({ gfm: true, breaks: false })

function cleanNode(node: Node) {
  for (const child of Array.from(node.childNodes)) {
    if (child.nodeType === 3) continue
    if (child.nodeType !== 1) { child.parentNode?.removeChild(child); continue }
    const el = child as Element
    if (!ALLOWED.has(el.tagName)) {
      el.replaceWith(document.createTextNode(el.textContent ?? ''))
      continue
    }
    const href  = el.getAttribute('href')
    const start = el.getAttribute('start')
    Array.from(el.attributes).forEach(a => el.removeAttribute(a.name))
    if (el.tagName === 'A' && href && /^(https?:\/\/|mailto:)/i.test(href)) {
      el.setAttribute('href', href)
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noopener noreferrer')
    }
    if (el.tagName === 'OL' && /^\d+$/.test(start ?? '')) el.setAttribute('start', start!)
    cleanNode(el)
  }
}

function enhanceCodeBlocks(root: HTMLElement) {
  for (const pre of Array.from(root.querySelectorAll('pre'))) {
    if (pre.parentElement?.classList.contains('code-block-wrap')) continue
    const wrap = document.createElement('div')
    wrap.className = 'code-block-wrap'
    pre.parentNode?.insertBefore(wrap, pre)
    wrap.appendChild(pre)
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'code-copy-btn'
    btn.textContent = 'Copy'
    btn.setAttribute('aria-label', 'Copy code')
    btn.addEventListener('click', () => {
      const code = pre.querySelector('code')?.textContent ?? pre.textContent ?? ''
      const pending = navigator.clipboard?.writeText(code)
      if (!pending) return
      pending.then(() => {
        btn.textContent = 'Copied'
        window.setTimeout(() => { btn.textContent = 'Copy' }, 1500)
      }).catch(() => {})
    })
    wrap.appendChild(btn)
  }
}

export function renderMarkdown(target: HTMLElement, text: string) {
  const html = marked.parse(text, { renderer }) as string
  // Parse into an inert document, clean it there, then move the safe nodes
  // into the live DOM. Nothing uncleaned is ever inserted via innerHTML.
  const doc = new DOMParser().parseFromString(html, 'text/html')
  cleanNode(doc.body)
  const nodes = Array.from(doc.body.childNodes).map(n => document.importNode(n, true))
  target.replaceChildren(...nodes)
  enhanceCodeBlocks(target)
  // Render LaTeX math ($...$, $$...$$, \(...\), \[...\]) in the cleaned DOM.
  try {
    renderMathInElement(target, {
      delimiters: [
        { left: '$$', right: '$$', display: true },
        { left: '$', right: '$', display: false },
        { left: '\\(', right: '\\)', display: false },
        { left: '\\[', right: '\\]', display: true },
      ],
      throwOnError: false,
    })
  } catch {}
}
