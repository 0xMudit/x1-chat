import {expect,it,vi} from 'vitest'
import {join} from 'node:path'
import {EventEmitter} from 'node:events'
import {installed,choose,destination,launch} from './browsers.cjs'
import {parse} from './research.cjs'

const apps=installed({NODE_ENV:'test',ProgramFiles:'Apps'},()=>true)

it('only considers Firefox, Brave and Chrome in known install locations',()=>{
  expect(apps.map(x=>x.name)).toEqual(['Firefox','Brave','Chrome'])
  expect(installed({NODE_ENV:'test',ProgramFiles:'Apps',LOCALAPPDATA:'Local'},f=>f===join('Local','Google','Chrome','Application','chrome.exe'))).toEqual([{
    name:'Chrome',file:join('Local','Google','Chrome','Application','chrome.exe')
  }])
  expect(installed({NODE_ENV:'test'},()=>true)).toEqual([])
})
it.each(['Firefox','Brave','Chrome'])('routes chat and voice searches for %s',async name=>{
  for(const command of [
    'Open '+name+' and go to Google and search urbanization and down the notes',
    'Search Google for urbanization and download notes in '+name,
    'Hey Yuri, use '+name+' and download notes on urbanization'
  ])expect(parse(command)).toMatchObject({browser:name,notes:true,topic:'urbanization'})
  const request=parse('Open '+name)
  expect(request).toMatchObject({browser:name,launch:true})
  const showMessageBox=vi.fn(async()=>({response:1}))
  const selected=await choose({}, {showMessageBox},request,apps)
  expect(selected?.name).toBe(name)
  expect(showMessageBox).toHaveBeenCalledWith({},expect.objectContaining({buttons:['Cancel',name]}))
})
it('never silently falls back to another browser or opens a link on cancel',async()=>{
 const dialog={showMessageBox:async()=>({response:0})}
 await expect(choose({},dialog,parse('Open Firefox'),apps.slice(1))).rejects.toThrow(/Firefox/)
 await expect(choose({},dialog,parse('Google cats'),[])).rejects.toThrow(/Install/)
 expect(await choose({},dialog,parse('Google cats'),apps)).toBeUndefined()
 expect(parse('Open Chrome and search Google for cats in Brave')).toBeUndefined()
 expect(parse('Open Edge')).toBeUndefined()
 expect(parse('Search google for cats in Edge')).toBeUndefined()
 expect(parse('Open Chrome --other-argument')).toBeUndefined()
})
it.each(['file:///C:/temp','javascript:alert(1)','--app=foo','https://name:secret@example.org'])('rejects %s',input=>{
 expect(()=>destination(input)).toThrow()
})
it('uses one URL argument and no command shell',async()=>{
 const run=vi.fn(()=>{
   const proc=Object.assign(new EventEmitter(),{unref:vi.fn()})
   queueMicrotask(()=>proc.emit('spawn'))
   return proc
 })
 const url=parse('Search Google for A & B in Brave')!.url
 await launch(apps[1],url,run as unknown as typeof import('node:child_process').spawn)
 expect(run).toHaveBeenCalledWith(apps[1].file,['https://www.google.com/search?q=A%20%26%20B'],expect.objectContaining({shell:false}))
})

it('sends a single navigation action only to the selected window and supports cancellation',async()=>{
 const {browseOnce}=await import('./yuri-actions.cjs')
 const windows=[{browser:'Firefox',title:'Study',pid:100},{browser:'Brave',title:'Work',pid:200}]
 const invoke=vi.fn(async()=>({windows}))
 const controller=new AbortController()
 const run=(text:string,choice:()=>number)=>browseOnce(text,choice,controller.signal,invoke)
 await expect(run('next tab',()=>-1)).resolves.toBe(false)
 expect(invoke).toHaveBeenCalledTimes(1)
 await expect(run('scroll down',()=>1)).resolves.toBe(true)
 expect(invoke).toHaveBeenLastCalledWith({...windows[1],op:'browser',text:'scroll down'},controller.signal)
 await expect(run('press enter',()=>0)).rejects.toThrow(/Unsupported/)
 await expect(run('previous tab',()=>{controller.abort();return 0})).rejects.toThrow()
 expect(invoke).toHaveBeenCalledTimes(4)
})
