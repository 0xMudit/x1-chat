// @vitest-environment jsdom
import React, {act,createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {expect,it,vi} from 'vitest'
import {MicTest} from './VoiceTools'

it.each([[1,'Very low input'],[16384,'peak 50%']] as const)('waits for microphone readiness and reports a peak of %i',async(peak,label)=>{
 vi.stubGlobal('React',React)
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true)
 let ready!:()=>void,finish!:(v:{peak:number})=>void
 const off=vi.fn(),meter=vi.fn(()=>new Promise<{peak:number}>(resolve=>{finish=resolve}))
 vi.stubGlobal('yuri',{meter,onReady:(fn:()=>void)=>{ready=fn;return off}})
 const box=document.createElement('div')
 const root=createRoot(box)
 try{
   act(()=>root.render(createElement(MicTest)))
   const button=box.querySelector('button')!
   act(()=>button.click())
   expect(box.textContent).toContain('Preparing')
   expect(button.disabled).toBe(true)
   act(()=>ready())
   expect(box.textContent).toContain('speak now')
   await act(async()=>{finish({peak})})
   expect(box.textContent).toContain(label)
   expect(button.disabled).toBe(false)
   expect(off).toHaveBeenCalledOnce()
 }finally{act(()=>root.unmount());vi.unstubAllGlobals()}
})
