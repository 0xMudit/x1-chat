// @vitest-environment jsdom
import React,{act,createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {it,expect,vi} from 'vitest'
import {Yuri} from './Yuri'

it('starts listening from chat, accepts a stop command and never opens a launch dialog',async()=>{
  vi.stubGlobal('React',React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true)
  vi.useFakeTimers()
  const host=document.createElement('div')
  host.innerHTML='<div id="yuri-inline"></div><form><div id="yuri-slot"></div></form><div id="app"></div>'
  document.body.append(host)
  const root=createRoot(host.querySelector('#app')!)
  const stop=vi.fn(async()=>{})
  const listen=vi.fn(async()=>({text:'stop Yuri'}))
  const stub=new Proxy({listen,stop,continuous:async()=>({ok:true}),remaining:async()=>60,desktop:async()=>({unavailable:[]})},{
    get:(o,k:string)=>Reflect.get(o,k)??(k.startsWith('on')?()=>()=>{}:async()=>{})
  })
  Object.defineProperty(window,'yuri',{value:stub,configurable:true})
  try{
    await act(async()=>root.render(createElement(Yuri,{home:true})))
    const trigger=host.querySelector<HTMLButtonElement>('.yuri-trigger')!
    await act(async()=>trigger.click())
    expect(document.querySelector('[role="dialog"]')).toBeNull()
    expect(trigger.getAttribute('aria-pressed')).toBe('true')
    await act(async()=>{await vi.advanceTimersByTimeAsync(580)})
    expect(listen).toHaveBeenCalledTimes(1)
    expect(stop).toHaveBeenCalledTimes(1)
    expect(trigger.getAttribute('aria-pressed')).toBe('false')
    await act(async()=>{await vi.advanceTimersByTimeAsync(1300)})
    expect(listen).toHaveBeenCalledTimes(1)
  }finally{
    act(()=>root.unmount())
    host.remove()
    Reflect.deleteProperty(window,'yuri')
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
