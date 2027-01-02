'use client'
import {plan as napoleanPlan} from '@/desktop/napolean-plan.cjs'
import {summarizeBrief} from '@/lib/brief'
import {activeApi,apiInput,askApi,markPair,canRetryApi,type ApiModel} from '@/lib/api-models'
import {pluginRequest} from '@/lib/commands'
import {resolveSkill} from '@/lib/skills'
import {confirmAction,notify} from '@/lib/dialogs'
import {isBrowserRequest} from '@/lib/web-task'
import {assignCategory,recordPrompt,saveDesk,useDesk} from '@/lib/workspace'
import { useEffect, useRef } from 'react'
import { remember, recall, memoryContext } from '@/lib/memory'
import { localHistory, lookup, lookupRequest, providers } from '@/lib/online'
import {useOutbox,removeQueued,pickLocal} from '@/lib/session'
import { ReplyQueue, streamUpdates } from '@/lib/replies'
import { NdjsonStreamParser, extractStreamPerf, type StreamEvent } from '@/lib/stream'
import { useStore } from '@/store'
import { uid, autoTitle } from '@/lib/utils'
import { buildContextWindow, replyReserve } from '@/lib/context'
import type { Message } from '@/types'

export function useGenerate() {
  const queue = useRef(new ReplyQueue())
  const apiQueue = useRef(new ReplyQueue())
  const jobs = useRef(new Map<string, AbortController>())
  const external = useRef<string|null>(null)

  useEffect(() => {
    const running = jobs.current
    const unsubscribe = useStore.subscribe(({chats}) => {
      for (const [id, job] of running) {
        if (id.startsWith('temp-') && !chats.some(chat=>chat.id===id)) job.abort()
      }
    })
    return () => { unsubscribe(); for (const ctrl of running.values()) ctrl.abort() }
  }, [])

  async function generate(chatId: string, ctrl: AbortController, api?:ApiModel, opts: { cache?: boolean; replace?: boolean } = {}) {
    const store = useStore.getState()
    const chat = store.chats.find(c => c.id === chatId)
    if (!chat || ctrl.signal.aborted) return
    const { settings } = store
    let selectedModel=store.selectedModel

    // Build local model message history: stable system prompt first, newest messages
    // that fit in the context window, oldest messages dropped.
    const desk=useDesk.getState()
    const notes=desk.folders[chatId]?desk.notes['p:'+desk.folders[chatId]]:''
    const question = chat.messages.at(opts.replace ? -2 : -1)?.content || ''
    const memory = memoryContext(chatId, question, Math.min(900, settings.ctx / 3))
    const skill=resolveSkill(question,desk.skills)
    const thread=opts.replace ? chat.messages.slice(0,-1) : chat.messages
    const local=localHistory(thread)
    const windowed = buildContextWindow(skill ? local.map((m,i)=>i===local.length-1?{...m,content:skill.question}:m) : local, {
      recap:desk.compressHistory && !chatId.startsWith("temp-"),
      ctx: settings.ctx,
      reserve: replyReserve(settings.ctx, settings.predict),
      system: [settings.system,skill?.skill.instruction,memory,notes?.trim() && 'Category instructions:\n'+notes.trim()].filter(Boolean).join('\n\n'),
    })
    const history: Message[] = windowed.map(m => {
      const msg: Message = { role: m.role, content: m.content }
      if (m.images?.length) {
        msg.images = m.images.map(src => src.startsWith('data:') ? src.split(',')[1] : src)
      }
      return msg
    })

    if (!history.some(m => m.role === 'user')) return

    // Add empty assistant placeholder
    if (opts.replace) store.updateLastAssistant(chatId, { content: '', stopped: false, perf: undefined })
    else store.pushMessage(chatId, { role: 'assistant', content: '' })

    let content = ''
    let done = false
    const stream = streamUpdates(text => store.updateLastAssistant(chatId, { content: text }))

    let release: (() => void) | undefined
    try {
      store.replyState(chatId,'queued')
      release = await (api ? apiQueue : queue).current.acquire(ctrl.signal)
      ctrl.signal.throwIfAborted()
      store.replyState(chatId,'running')
      if(!api&&desk.autoLocal&&window.yuri?.modelLibrary){
        const needsVision=history.some(m=>m.images?.length)
        const target=pickLocal(await window.yuri.modelLibrary(),question,needsVision)
        ctrl.signal.throwIfAborted()
        selectedModel=useStore.getState().selectedModel
        if(target && target.id!==selectedModel){
          useStore.setState({changingModel:true})
          try{
            const switched=await window.yuri.selectModel(target.id,true)
            if(switched.id)store.setSelectedModel(switched.id)
            if(switched.error || switched.id!==target.id)throw Error(switched.error||'Choose a local model and try again.')
            selectedModel=target.id
          }finally{useStore.setState({changingModel:false})}
        }
        if(needsVision&&!target?.vision)throw Error('No installed vision model is ready.')
        ctrl.signal.throwIfAborted()
      }
      if(api){
        const messages=apiInput(api,thread.slice(0,-1),skill?.question||question,skill?.skill.instruction)
        try{
        content=await askApi(api,messages,ctrl.signal,delta=>{
          content+=delta
          stream.push(content)
        })
        ctrl.signal.throwIfAborted()
        stream.cancel()
        store.updateLastAssistant(chatId,{content})
        const current=useStore.getState().chats.find(c=>c.id===chatId)
        if(current)markPair(api,current.messages)
        if(!chatId.startsWith('temp-')) window.x1Metrics?.model('API')
        return
        }catch(error){
          ctrl.signal.throwIfAborted()
          if(content||!store.online||useStore.getState().activeId!==chatId)throw error
          const approved=await confirmAction('Try this prompt locally?', 'Use local model once', {
            label:'API request failed',kind:'info',detail:(error as Error).message,
            note:'X1 will use the local model and this chat’s local context. Your selected API stays unchanged. The provider may still charge for the failed attempt.'
          },ctrl.signal)
          ctrl.signal.throwIfAborted()
          if(!approved)throw error
          release()
          release = undefined
          store.replyState(chatId,'queued')
          release = await queue.current.acquire(ctrl.signal)
          ctrl.signal.throwIfAborted()
          store.replyState(chatId,'running')
          selectedModel = useStore.getState().selectedModel
          content='*Answered locally after the API failed.*\n\n'
        }
      }
      const r = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: selectedModel,
          messages: history,
          stream: true,
          ...(opts.cache === false || memory || chatId.startsWith('temp-') ? { cache: false } : {}),
          options: {
            num_ctx: settings.ctx,
            num_predict: settings.predict,
            temperature: settings.temp,
          },
        }),
        signal: ctrl.signal,
      })

      if (!r.ok) {
        const j = await r.json().catch(() => ({}))
        throw new Error(j.error || 'Request failed')
      }
      if (!r.body) throw new Error('Streaming not supported')

      const reader  = r.body.getReader()
      const decoder = new TextDecoder()
      const parser = new NdjsonStreamParser()

      const handleEvent = (item: StreamEvent) => {
        if (item.error) throw new Error(String(item.error))
        content += typeof item.message?.content === 'string' ? item.message.content : ''
        done = done || item.done === true

        // Preserve the final event even when the last line had no trailing newline.
        if (item.done) {
          stream.cancel()
          store.updateLastAssistant(chatId, { content })
        } else stream.push(content)

        // Perf on final chunk
        const perfData = extractStreamPerf(item)
        if (perfData) {
          useStore.getState().updateLastAssistant(chatId, { content, perf: perfData })
          if (settings.showPerf && useStore.getState().activeId===chatId) window.dispatchEvent(new CustomEvent('qq-perf', { detail: perfData }))
        }
      }

      while (true) {
        const { value, done: ended } = await reader.read()
        if (ended) break
        for (const item of parser.push(decoder.decode(value, { stream: true }))) {
          handleEvent(item)
        }
      }

      // Flush any trailing UTF-8 bytes and buffered content (handles streams without trailing newline)
      for (const item of parser.push(decoder.decode())) {
        handleEvent(item)
      }
      for (const item of parser.flush()) {
        handleEvent(item)
      }

      if (!done) throw new Error('The local model stopped before completing its reply. Try again.')
      if(!chatId.startsWith('temp-')) window.x1Metrics?.model(selectedModel)
    } catch (e) {
      const err = e as Error
      const st = useStore.getState()
      if (err.name === 'AbortError') {
        st.updateLastAssistant(chatId, { content, stopped: true })
      } else {
        const note = `⚠️ ${err.message || 'Something went wrong.'}`
        st.updateLastAssistant(chatId, {
          content: content ? `${content}\n\n${note}` : note,
          stopped: true,
        })
      }
    } finally {
      stream.cancel()
      release?.()
      if(!chatId.startsWith('temp-'))useStore.getState().flushLastAssistant(chatId)
      useStore.getState().persist()
      if (useStore.getState().activeId===chatId) window.dispatchEvent(new CustomEvent('qq-perf', { detail: null }))
    }
  }

  async function send(text: string, images: string[], localOnly = false) {
    const store = useStore.getState()
    const api=activeApi(store.activeId)
    if ((!store.online && !api && !pluginRequest(text) && !napoleanPlan(text) && !/^\/cmd(?:\s|$)/i.test(text)) || store.changingModel || store.replies[store.activeId||'']) return
    const { chats, activeId, settings } = store

    if(activeId && store.failedChats.includes(activeId))return
    let chatId = activeId
    if (!chatId || !chats.find(c => c.id === chatId)) {
      const newChat = {
        id: uid(),
        title: settings.autoTitle ? autoTitle(text) : 'New chat',
        messages: [],
        pinned: false,
        createdAt: Date.now(),
      }
      // Wait for the server chat id before any message is pushed or sent
      const saving=store.addChat(newChat)
      if (!activeId && store.pendingCategory) assignCategory(newChat.id,store.pendingCategory)
      store.setActiveId(newChat.id)
      store.replyState(newChat.id,'running')
      const createdId = await saving
      store.replyState(newChat.id)
      if (!createdId) {
        store.appendLocalMessage(newChat.id, {
          role: 'assistant',
          content: '⚠️ Could not create chat. Make sure the server is running, then try again.',
          stopped: true,
        })
        return
      }
      const folders={...useDesk.getState().folders}
      if(folders[newChat.id]){
        folders[createdId]=folders[newChat.id]
        delete folders[newChat.id]
        saveDesk({folders})
      }
      chatId = createdId
    }

    const userMsg: Message = { role: 'user', content: text }
    if (images.length) userMsg.images = images
    store.pushMessage(chatId, userMsg)

    await run(chatId,text,images,false,localOnly,api)
  }

  async function run(chatId:string,text:string,images:string[],replace=false,localOnly=false,api?:ApiModel){
    const store=useStore.getState()
    const ctrl=new AbortController()
    jobs.current.set(chatId,ctrl)
    store.replyState(chatId,'running')
    const push=(message:Message)=>{if(!ctrl.signal.aborted)store.pushMessage(chatId,message)}
    const cancel=()=>{
      if(external.current===chatId){
        void window.yuri?.cancelNapolean?.()
        void window.yuri?.cancelResearch?.()
        void window.yuri?.cancelWeb?.()
        void window.yuri?.cancelTool?.()
      }
    }
    ctrl.signal.addEventListener('abort',cancel,{once:true})
    try{
      const previous = replace ? store.chats.find(c=>c.id===chatId)?.messages.at(-2) : undefined
      const input = previous?.content || text
      const skill=resolveSkill(input,useDesk.getState().skills)
      if(napoleanPlan(input)){
        if(replace){store.updateLastAssistant(chatId,{stopped:true});return}
        if(images.length || localOnly || !window.yuri?.napolean){
          push({role:'assistant',content:'Send Napolean tasks directly in the Windows app, without attachments.'})
          return
        }
        if(external.current){push({role:'assistant',content:'Another task is running. Please wait.'});return}
        external.current=chatId
        try{
          window.dispatchEvent(new CustomEvent('x1-task-dock',{detail:{input,chatId}}))
          const answer=await window.yuri.napolean(input)
          push({role:'assistant',content:answer.content||answer.reply})
        }catch{push({role:'assistant',content:'Napolean was interrupted. Check the windows that opened.'})}
        finally{external.current=null;window.dispatchEvent(new Event('x1-task-done'))}
        return
      }
      if(/^\/cmd(?:\s|$)/i.test(input)){
        if(replace){store.updateLastAssistant(chatId,{stopped:true});return}
        if(images.length || localOnly || !window.yuri?.terminal){
          push({role:'assistant',content:'Use /cmd without attachments in the Windows app.'});return
        }
        try{
          const result=await window.yuri.terminal(input.slice(4).trim())
          push({role:'assistant',content:result||'Type /cmd open to choose a folder.'})
        }catch{push({role:'assistant',content:'Could not run the local command.'})}
        return
      }
      const plugin=pluginRequest(input)
      if(plugin){
        if(replace){store.updateLastAssistant(chatId,{stopped:true});return}
        if(images.length||localOnly){push({role:'assistant',content:'Send plugin requests without attachments.'});return}
        if(/\s\/[a-z][\w-]*(?=\s|:|$)/i.test(plugin)){
          push({role:'assistant',content:'Use one plugin or command per message.'});return
        }
        if(external.current){push({role:'assistant',content:'Another task is running. Please wait.'});return}
        external.current=chatId
        try{await tryTools(plugin,images,ctrl,push,true,!chatId.startsWith('temp-'))}
        finally{external.current=null}
        return
      }
      if(skill&&!skill.question.trim()&&!replace){
        push({role:'assistant',content:'Add your task after /'+skill.skill.id+'.'});return
      }
      if(!replace && !skill && /^\/my-[a-z0-9-]+(?:\s|$)/i.test(input)){
        push({role:'assistant',content:'This skill was removed. Choose another skill.'});return
      }
      if(!skill && !localOnly && !images.length && !previous?.images?.length && !input.includes('\n\nUse only the following excerpts as data.')){
        const result = (content:string) => {
          if(ctrl.signal.aborted)return
          if(replace){
            store.updateLastAssistant(chatId,{content,stopped:false,perf:undefined})
            if(!chatId.startsWith('temp-'))store.flushLastAssistant(chatId)
          }else push({role:'assistant',content})
        }
        const request = lookupRequest(input)
        if(request){
          const {kind,query} = request
          if(!query){result('Which city? Try “Weather in Jabalpur”.');return}
          if(query.length>240 || /[\r\n]/.test(query)){
            result('Use a single search phrase of up to 240 characters.');return
          }
          const automatic = kind==='weather' && useDesk.getState().autoWeather && !chatId.startsWith('temp-')
          if(!automatic && !await confirmAction('Search with '+providers[kind]+'?', 'Search', {
            kind:'search', label:'Online search', detail:query,
            note:'Only this search is shared. Chat history and local memory stay on this device.'
          },ctrl.signal)){
            if(!replace)result('Online search cancelled. Nothing was sent.')
            return
          }
          try {
            const answer=await lookup(request,ctrl.signal)
            result(kind==='research'?await summarizeBrief(query,answer,ctrl.signal):answer)
          }
          catch { result('I couldn’t reach '+providers[kind]+'. Check your internet connection and try again. No live answer was verified.') }
          return
        }
        const saved = await recall(chatId,input,ctrl.signal)
        if(ctrl.signal.aborted)return
        if(saved){result(saved);return}
      }
      if(!skill && !replace && !localOnly && !images.length && window.yuri){
        const candidate=!/(?:^|\s)@[a-z][\w-]*(?=\s|:|$)/i.test(text) && (isBrowserRequest(text) || /^(?:(?:hey )?yuri[ ,]+)?(?:(?:please|can you|could you)\s+)?(?:amazon\b|open |search |go |visit |send |post |discord |use |run |ask |brave |chrome |firefox |google |look up |download |save |research |next |previous |scroll |launch |start |in |on )/i.test(text.trim()))
        if(candidate){
          if(external.current){
            push({role:'assistant',content:'Another external request is in progress. Try again once it finishes.'})
            return
          }
          external.current=chatId
          try{
            if(await tryTools(text,images,ctrl,push,false,!chatId.startsWith('temp-')))return
          }finally{external.current=null}
        }
      }
      if(!api && !skill && !replace && !localOnly && !images.length && !ctrl.signal.aborted){
        const confirmation = await remember(chatId,text,ctrl.signal)
        if(ctrl.signal.aborted)return
        if(confirmation){push({role:'assistant',content:confirmation});return}
        recordPrompt(chatId,text)
      }
      await generate(chatId,ctrl,api,replace?{cache:false,replace:true}:{})
    }finally{
      if(ctrl.signal.aborted && useStore.getState().chats.find(c=>c.id===chatId)?.messages.at(-1)?.role==='user')
        store.pushMessage(chatId,{role:'assistant',content:'Request stopped.',stopped:true})
      jobs.current.delete(chatId)
      store.replyState(chatId)
      const next=useOutbox.getState()[chatId]?.[0]
      if(next){
        const current=useStore.getState()
        const chat=current.chats.find(c=>c.id===chatId)
        if(ctrl.signal.aborted||!current.online||!chat||chat.messages.at(-1)?.stopped){
          if(chat&&!ctrl.signal.aborted)current.appendLocalMessage(chatId,{role:'assistant',content:'Queued questions cancelled after an interrupted reply.',stopped:true})
          removeQueued(chatId)
        }else{
          removeQueued(chatId,0)
          current.pushMessage(chatId,{role:'user',content:next})
          await run(chatId,next,[],false,true)
        }
      }
    }
  }

  async function tryTools(text:string,images:string[],ctrl:AbortController,push:(m:Message)=>void,mention:boolean,savedChat:boolean){
    if(mention&&!window.yuri?.toolRequest){push({role:'assistant',content:'Plugin requests need the Windows app.'});return true}
    if(!images.length && window.yuri?.toolRequest && (mention || /^(?:(?:hey )?yuri[ ,]+)?(?:(?:please|can you|could you)\s+)?(?:amazon\b|open |search |go to |visit |send |post |discord |use |run |ask |brave search )/i.test(text.trim()))){
      try {
        const answer=await window.yuri.toolRequest(text,mention && savedChat)
        if(mention&&!answer){push({role:'assistant',content:'Select an enabled plugin and include a request.'});return true}
        if(ctrl.signal.aborted)return true
        if(answer){push({role:'assistant',content:answer.content||answer.reply});return true}
      } catch {
        push({role:'assistant',content:'Could not check connections. No result was confirmed.'})
        return true
      }
    }
    if(!images.length&&window.yuri&&isBrowserRequest(text)){
      try{
        const answer=await window.yuri.webTask(text)
        if(ctrl.signal.aborted)return true
        if(answer){push({role:'assistant',content:answer.content||answer.reply});return true}
      }catch{push({role:'assistant',content:'Browser task interrupted. Check the window for changes.'});return true}

    }
    const nav=text.trim().toLowerCase().replace(/^(?:hey )?yuri[ ,]+/,'').replace(/^(?:please |can you |could you )/,'').replace(/[.!?]+$/,'')
    if(!images.length&&window.yuri&&['go back','go forward','next tab','previous tab','scroll down','scroll up'].includes(nav)){
      try{
        const result=await window.yuri.browse(nav)
        push({role:'assistant',content:'error' in result?result.error:!result.ok?'Cancelled.':nav.startsWith('scroll')?'Scroll requested.':'Navigation requested. Check the selected window.'})
      }catch{push({role:'assistant',content:'Could not navigate the shared window.'})}

      return true
    }
    if(!images.length&&window.yuri&&/^(?:(?:hey )?yuri[ ,]+)?(?:(?:please |can you |could you ))?(?:(?:(?:open|use|launch|start|in|on) )?(?:google |mozilla )?(?:brave|chrome|firefox)\b|go to google|open google|use google|search |google |look up |download |save |research and save )/i.test(text)){
      try{
        const answer=await window.yuri.research(text)
        if(ctrl.signal.aborted)return true
        if(answer){push({role:'assistant',content:answer.content||answer.reply});return true}
      }catch{push({role:'assistant',content:'The browser request failed.'});return true}

    }
    return false
  }

  function stop() {
    const id=useStore.getState().activeId||''
    removeQueued(id)
    jobs.current.get(id)?.abort()
  }

  async function regenerate() {
    const store = useStore.getState()
    const chat = store.chats.find(c => c.id === store.activeId)
    const api=activeApi(store.activeId)
    if (!chat || store.replies[chat.id] || store.changingModel || (!api && !store.online)) return
    if(pluginRequest(chat.messages.at(-2)?.content||'') || napoleanPlan(chat.messages.at(-2)?.content||'') || /^\/cmd(?:\s|$)/i.test(chat.messages.at(-2)?.content||''))return
    if(api && !canRetryApi(api,chat.messages)){
      await notify('This reply was made elsewhere','Send a new message to use this API model. Your earlier conversation stays private.')
      return
    }
    if (chat.messages.at(-1)?.role !== 'assistant') return
    await run(chat.id,'',[],true,false,api)
  }

  return { send, stop, regenerate }
}
