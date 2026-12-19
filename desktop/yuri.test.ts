import { describe, expect, it } from 'vitest'
import { plan, commands } from './yuri.cjs'

describe('Yuri commands', () => {
  it('routes every fixed grammar phrase to a supported command', () => {
    for (const command of commands) expect(['unsupported','question','invalid']).not.toContain(plan(command).kind)
  })
  it('opens only named Windows apps and known folders', () => {
    expect(plan('Hey Yuri, could you open calculator please?')).toEqual({kind:'app',name:'calculator'})
    expect(plan('Show my pictures folder')).toEqual({kind:'folder',name:'pictures'})
    expect(plan('Open Windows Settings')).toEqual({kind:'settings'})
    expect(plan('Switch to dark mode.')).toEqual({kind:'dark'})
    expect(plan('What time is it?')).toEqual({kind:'time'})
  })
  it('does not turn free text or compound requests into programs', () => {
    for(const text of ['open calculator && echo test', 'open cmd', 'open C:\\Temp\\foo.exe', 'open https://example.org', 'open calculator and delete a file', 'delete a file', 'run powershell']) {
      expect(plan(text).kind).toBe('unsupported')
    }
    expect(plan('Explain how a computer works').kind).toBe('question')
    expect(plan('x'.repeat(1001)).kind).toBe('invalid')
  })
  it('treats note and search contents as literal data for review', () => {
    expect(plan('Take a note, Open Calculator')).toEqual({kind:'note',value:'Open Calculator'})
    expect(plan('Search the web for trains & buses')).toEqual({kind:'search',value:'trains & buses'})
    expect(plan('cancel')).toEqual({kind:'stop'})
  })
})
