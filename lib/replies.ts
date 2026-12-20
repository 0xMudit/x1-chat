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
