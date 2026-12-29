// A later keyboard shortcut or click takes priority over pending navigation.
let pending = 0
export function focusAfterRender(selector: string) {
  cancelAnimationFrame(pending)
  const before = document.activeElement
  pending = requestAnimationFrame(() => {
    pending = 0
    if (document.activeElement !== before && document.activeElement !== document.body) return
    document.querySelector<HTMLElement>(selector)?.focus()
  })
}
