// The Windows engine has one inference slot. Keep requests from other chats
// out of its HTTP timeout until the slot is free.
export class ReplyQueue {
  private busy = false
  private waiting: Array<() => void> = []

  async acquire(signal: AbortSignal) {
    signal.throwIfAborted()
    if (this.busy) {
      await new Promise<void>((resolve, reject) => {
        const start = () => {
          signal.removeEventListener('abort', cancel)
          resolve()
        }
        const cancel = () => {
          this.waiting = this.waiting.filter(entry => entry !== start)
          reject(signal.reason)
        }
        this.waiting.push(start)
        signal.addEventListener('abort', cancel, { once: true })
      })
    } else this.busy = true
    return () => {
      const next = this.waiting.shift()
      if (next) next()
      else this.busy = false
    }
  }
}

// Paint the first text immediately, then coalesce fast bursts of tokens.
// No pending timer may overwrite final stats, a stopped answer or the next reply.
export function streamUpdates(write: (text: string) => void) {
  let pending: ReturnType<typeof setTimeout> | undefined
  let latest = ''
  let last = -Infinity
  function cancel() {
    if (pending !== undefined) clearTimeout(pending)
    pending = undefined
  }
  function flush() {
    cancel()
    last = performance.now()
    write(latest)
  }
  function push(text: string) {
    if (!text || text === latest) return
    latest = text
    const delay = 48 - (performance.now() - last)
    if (delay <= 0) flush()
    else pending ??= setTimeout(flush, delay)
  }
  return { push, cancel }
}
