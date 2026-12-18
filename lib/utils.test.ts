import { describe, it, expect } from 'vitest'
import { autoTitle, estimateTokens, formatTokenCount } from '@/lib/utils'

describe('autoTitle', () => {
  it('returns "New chat" for empty input', () => {
    expect(autoTitle('')).toBe('New chat')
    expect(autoTitle('   ')).toBe('New chat')
  })

  it('collapses whitespace and trims', () => {
    expect(autoTitle('  hello   world \n again ')).toBe('hello world again')
  })

  it('cuts long input to 60 characters', () => {
    expect(autoTitle('a'.repeat(100))).toHaveLength(60)
  })
})

describe('estimateTokens', () => {
  it('uses about 4 characters per token', () => {
    expect(estimateTokens('')).toBe(0)
    expect(estimateTokens('abcd')).toBe(1)
    expect(estimateTokens('abcde')).toBe(2)
  })
})

describe('formatTokenCount', () => {
  it('shows small counts as-is', () => {
    expect(formatTokenCount(0)).toBe('0 tok')
    expect(formatTokenCount(999)).toBe('999 tok')
  })

  it('shows large counts in k', () => {
    expect(formatTokenCount(1000)).toBe('1.0k tok')
    expect(formatTokenCount(2500)).toBe('2.5k tok')
  })
})
