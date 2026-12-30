// Use absolute indexes for bookmarks, search, and React keys. A null start follows the tail.
export const pageSize = 60
export function messageWindow(length: number, start: number | null) {
  const latest = Math.max(0, length - pageSize)
  const first = start === null ? latest : Math.max(0, Math.min(start, latest))
  return { first, end: Math.min(first + pageSize, length) }
}
