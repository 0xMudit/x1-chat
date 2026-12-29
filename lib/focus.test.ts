// @vitest-environment jsdom
import {expect,it,vi} from 'vitest'
import {focusAfterRender} from './focus'

it('never steals sidebar focus after starting a new chat',()=>{
  vi.useFakeTimers()
  try {
    document.body.innerHTML='<textarea id="promptInput"></textarea><input id="search">'
    const search=document.getElementById('search')!
    focusAfterRender('#promptInput')
    search.focus()
    vi.advanceTimersByTime(35)
    expect(document.activeElement).toBe(search)
    focusAfterRender('#promptInput')
    focusAfterRender('#search')
    vi.advanceTimersByTime(35)
    expect(document.activeElement).toBe(search)
    focusAfterRender('#promptInput')
    vi.advanceTimersByTime(35)
    expect(document.activeElement?.id).toBe('promptInput')
  } finally {
    document.body.replaceChildren()
    vi.useRealTimers()
  }
})
