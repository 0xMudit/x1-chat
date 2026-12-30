import {it,expect,vi,afterEach} from 'vitest'
import {useStore} from './index'

vi.mock('@/lib/dialogs',()=>({notify:vi.fn()}))
afterEach(()=>{vi.unstubAllGlobals();vi.restoreAllMocks()})
it('loads four histories concurrently, retains successful messages and identifies a failed chat',async()=>{
 let count=0,peak=0
 vi.stubGlobal('fetch',async (url:string)=>{
  if(url==='/api/chats')return Response.json(Array.from({length:9},(_,id)=>({id:String(id),title:'Test'})))
  if(url==='/api/preferences')return Response.json({})
  peak=Math.max(++count,peak)
  await new Promise(r=>setTimeout(r,5))
  count--
  return url.includes('/3/')?new Response(null,{status:503}):Response.json([{id:'m',role:'user',content:'ok'}])
 })
 await useStore.getState().hydrate()
 expect(peak).toBe(4)
 expect(useStore.getState().failedChats).toEqual(['3'])
 expect(useStore.getState().chats.filter(c=>c.messages.length)).toHaveLength(8)
})
it('survives a failed API and corrupted local storage',async()=>{
 vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error('Unavailable')))
 vi.spyOn(console,'error').mockImplementation(()=>{})
 vi.stubGlobal('localStorage',{getItem:(k:string)=>['qqchat.chats','qqchat.settings'].includes(k)?'{broken':null})
 await useStore.getState().hydrate()
 expect(useStore.getState().chats).toEqual([])
 expect(useStore.getState().hydrated).toBe(true)
})
