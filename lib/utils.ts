import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function uid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2)
}

export function autoTitle(text: string): string {
  return text.replace(/\s+/g, ' ').trim().slice(0, 60) || 'New chat'
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4)
}

export function formatTokenCount(n: number): string {
  return n > 999 ? (n / 1000).toFixed(1) + 'k tok' : n + ' tok'
}

export function shortModelName(name: string): string {
  if (!name) return ''
  const clean = name.replace(/^hf\.co\//i, '')
  const parts = clean.split('/')
  return parts[parts.length - 1] || name
}

export function downloadText(text: string, filename: string, mime: string) {
  const url = URL.createObjectURL(new Blob([text], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
