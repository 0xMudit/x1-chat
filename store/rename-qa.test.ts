import { it, expect, vi, afterEach } from 'vitest'
import { useStore } from './index'
const chat = {id:'qa',title:'First',pinned:false,messages:[],createdAt:1}
afterEach(()=>{vi.unstubAllGlobals();useStore.setState({chats:[]})})
it('reconciles rejected metadata edits and keeps a later rename',async()=>{
 const calls:string[]=[]
 vi.stubGlobal('fetch',vi.fn(async (_url,opts)=>{
   calls.push(opts?.method || 'GET')
   if(calls.length === 1)return new Response('{}',{status:400})
   return Response.json(chat)
 }))
 useStore.setState({chats:[chat]})
 useStore.getState().updateChat('qa',{title:'Old',pinned:true})
 useStore.getState().updateChat('qa',{title:'New'})
 await vi.waitFor(()=>expect(calls).toEqual(['PUT','GET','PUT']))
 expect(useStore.getState().chats[0]).toMatchObject({title:'New',pinned:false})
})
it('does not persist temporary chat titles',()=>{
 const fetch=vi.fn()
 vi.stubGlobal('fetch',fetch)
 useStore.setState({chats:[{...chat,id:'temp-qa'}]})
 useStore.getState().updateChat('temp-qa',{title:'Private'})
 expect(useStore.getState().chats[0].title).toBe('Private')
 expect(fetch).not.toHaveBeenCalled()
})
