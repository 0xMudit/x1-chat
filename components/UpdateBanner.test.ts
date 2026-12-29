// @vitest-environment jsdom
import React, {act,createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {it,expect,vi} from 'vitest'
import {useStore} from '@/store'
import {UpdateBanner} from './UpdateBanner'
import type {UpdaterState} from '@/types/updater'

it('waits for a verified update and idle chat, respects Later and updates on explicit request',async()=>{
  vi.stubGlobal('React',React)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true)
  vi.useFakeTimers()
  const host=document.createElement('div')
  document.body.appendChild(host)
  const root=createRoot(host)
  const ready:UpdaterState={status:'downloaded',version:'2.0.2-beta.21'}
  const update=vi.fn(async()=>ready)
  let publish:(s:UpdaterState)=>void=()=>{}
  const off=vi.fn()
  window.x1Updater={getState:async()=>({status:'downloading',progress:10}),update,
    check:async()=>ready,pause:async()=>ready,onStatus:fn=>{publish=fn;return off}}
  const popup=()=>document.querySelector('[role=alertdialog]')
  const settle=async()=>act(async()=>{await vi.advanceTimersByTimeAsync(500)})
  try {
    await act(async()=>root.render(createElement(UpdateBanner)))
    await settle()
    expect(popup()).toBeNull()
    act(()=>{useStore.setState({generating:true});publish(ready)})
    await settle()
    expect(popup()).toBeNull()
    const other=document.createElement('div')
    other.setAttribute('role','dialog')
    document.body.appendChild(other)
    act(()=>useStore.setState({generating:false}))
    await settle()
    expect(popup()).toBeNull()
    other.remove()
    await settle()
    expect(popup()?.textContent).toContain('Beta 21 is ready')
    expect(document.activeElement?.textContent).toBe('Later')
    act(()=>document.querySelector<HTMLButtonElement>('.x1-popup-actions button')!.click())
    act(()=>publish({...ready}))
    await settle()
    expect(popup()).toBeNull()
    expect(update).not.toHaveBeenCalled()
    act(()=>publish({...ready,version:'2.0.2-beta.22'}))
    await settle()
    expect(popup()?.textContent).toContain('Beta 22 is ready')
    act(()=>document.querySelector<HTMLButtonElement>('.x1-popup-actions [data-action=true]')!.click())
    expect(update).toHaveBeenCalledTimes(1)
  }finally{
    act(()=>root.unmount())
    useStore.setState({generating:false})
    host.remove()
    delete window.x1Updater
    vi.useRealTimers()
    vi.unstubAllGlobals()
  }
})
