import {it,expect,vi,afterEach} from 'vitest'
import {useStore} from './index'
import {ACTIVE_CHAT_KEY, RECOVERY_KEY} from '@/lib/recovery'

vi.mock('@/lib/dialogs',()=>({notify:vi.fn()}))
afterEach(()=>{useStore.setState({activeId:null,chats:[],failedChats:[],hydrated:false});vi.unstubAllGlobals();vi.restoreAllMocks()})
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
it('does not auto-reopen a repeatedly failing chat on fallback hydrate while keeping saved chats',async()=>{
 const saved=[{id:'bad-chat',title:'Broken',pinned:false,createdAt:1,messages:[{role:'user',content:'hi'}]}]
 const data=new Map<string,string>([
  ['qqchat.chats',JSON.stringify(saved)],
  [ACTIVE_CHAT_KEY,'bad-chat'],
  [RECOVERY_KEY,JSON.stringify({'bad-chat':{count:2,updatedAt:Date.now()}})],
 ])
 vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error('Unavailable')))
 vi.spyOn(console,'error').mockImplementation(()=>{})
 vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)})
 await useStore.getState().hydrate()
 expect(useStore.getState().activeId).toBeNull()
 expect(useStore.getState().chats).toEqual(saved)
 expect(data.get(ACTIVE_CHAT_KEY)).toBeUndefined()
})
it('still reopens a healthy chat on fallback hydrate',async()=>{
 const saved=[{id:'good-chat',title:'Healthy',pinned:false,createdAt:1,messages:[{role:'user',content:'hi'}]}]
 const data=new Map<string,string>([
  ['qqchat.chats',JSON.stringify(saved)],
  [ACTIVE_CHAT_KEY,'good-chat'],
 ])
 vi.stubGlobal('fetch',vi.fn().mockRejectedValue(Error('Unavailable')))
 vi.spyOn(console,'error').mockImplementation(()=>{})
 vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)})
 await useStore.getState().hydrate()
 expect(useStore.getState().activeId).toBe('good-chat')
 expect(useStore.getState().chats).toEqual(saved)
})
it('suppresses a blocked activeId and clears qqchat.active on API hydrate',async()=>{
 const data=new Map<string,string>([
  [ACTIVE_CHAT_KEY,'bad-chat'],
  [RECOVERY_KEY,JSON.stringify({'bad-chat':{count:2,updatedAt:Date.now()}})],
 ])
 useStore.setState({activeId:'bad-chat'})
 vi.stubGlobal('fetch',async (url:string)=>{
  if(url==='/api/chats')return Response.json([{id:'bad-chat',title:'Broken'}])
  if(url==='/api/preferences')return Response.json({})
  return Response.json([{id:'m',role:'user',content:'hi'}])
 })
 vi.stubGlobal('localStorage',{getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>data.set(k,v),removeItem:(k:string)=>data.delete(k)})
 await useStore.getState().hydrate()
 expect(useStore.getState().activeId).toBeNull()
 expect(useStore.getState().chats).toHaveLength(1)
 expect(data.get(ACTIVE_CHAT_KEY)).toBeUndefined()
})
