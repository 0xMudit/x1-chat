// Preload bridge for the desktop shell: exposes the auto-updater to the UI.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('x1Library',{documents:data=>ipcRenderer.invoke('x1:library',data)})
contextBridge.exposeInMainWorld('x1Metrics', {
  consent: on => ipcRenderer.invoke('metrics:consent',on),
  model: id => ipcRenderer.send('metrics:model',id),
})
contextBridge.exposeInMainWorld('x1Updater', {
  engineStatus:callback=>{
    const listener=(_event,message)=>callback(message)
    ipcRenderer.on('updater:engine',listener)
    return ()=>ipcRenderer.removeListener('updater:engine',listener)
  },
  rollback:()=>ipcRenderer.invoke('updater:rollback'),
  channel:value=>ipcRenderer.invoke('updater:channel',value),
  getState: () => ipcRenderer.invoke('updater:get-state'),
  pause:()=>ipcRenderer.invoke('updater:pause'),
  check: () => ipcRenderer.invoke('updater:check'),
  update: () => ipcRenderer.invoke('updater:update'),
  onStatus: callback => {
    const listener = (_event, state) => {
      try { callback(state) } catch {}
    }
    ipcRenderer.on('updater:status', listener)
    return () => ipcRenderer.removeListener('updater:status', listener)
  },
})
if (process.platform === 'win32') {
  ipcRenderer.on('x1:selection',(_,text)=>window.dispatchEvent(new CustomEvent('x1-compose',{detail:text})))
  contextBridge.exposeInMainWorld('yuriFiles',arg=>ipcRenderer.invoke('yuri:project',arg))
  contextBridge.exposeInMainWorld('yuri', {
    napoleanAccess: value=>ipcRenderer.invoke('yuri:napolean-access',value),
    napolean: text=>ipcRenderer.invoke('yuri:napolean',text),
    cancelNapolean: ()=>ipcRenderer.invoke('yuri:napolean-cancel'),
    welcome: () => ipcRenderer.invoke('yuri:welcome'),
    welcomed: () => ipcRenderer.invoke('yuri:welcomed'),
    background: () => ipcRenderer.invoke('yuri:background'),
    interrupt: () => ipcRenderer.invoke('yuri:interrupt'),
    dockStatus: state => ipcRenderer.invoke('yuri:dock-status',state),
    onDock: (prompt,voice,draft) => {
      const submit=(_,{text,id})=>{
        let ok=false
        try { ok=prompt(text) } finally { void ipcRenderer.invoke('yuri:accepted',{id,ok}) }
      }
      const editing=(_,value)=>draft(value)
      ipcRenderer.on('yuri:draft',editing)
      const toggle=(_,value)=>voice(value)
      ipcRenderer.on('yuri:prompt',submit)
      ipcRenderer.on('yuri:dock-voice',toggle)
      return ()=>{ipcRenderer.removeListener('yuri:draft',editing);ipcRenderer.removeListener('yuri:prompt',submit);ipcRenderer.removeListener('yuri:dock-voice',toggle)}
    },
    startTasks: (tokens,readOnly) => ipcRenderer.invoke('yuri:start-tasks',{tokens,readOnly}),
    checkpoint: op=>ipcRenderer.invoke('yuri:checkpoint',op),
    ocr: image=>ipcRenderer.invoke('yuri:ocr',image),
    webTask:text=>ipcRenderer.invoke('yuri:web-task',text),
    draftStarted:()=>ipcRenderer.invoke('yuri:draft-started'),
    engineIdle:()=>ipcRenderer.invoke('yuri:engine-idle'),
    engineReady:()=>ipcRenderer.invoke('yuri:engine-ready'),
    modelLibrary:()=>ipcRenderer.invoke('yuri:model-library'),
    manageModel:input=>ipcRenderer.invoke('yuri:model-manage',input),
    language:value=>ipcRenderer.invoke('yuri:language',value),
    onVoiceDownload:fn=>{
      const update=(_,v)=>fn(v)
      ipcRenderer.on('yuri:voice-download',update)
      return ()=>ipcRenderer.removeListener('yuri:voice-download',update)
    },
    pauseTask:value=>ipcRenderer.invoke('yuri:pause-task',value),
    selectModel:(id,installedOnly)=>ipcRenderer.invoke('yuri:model-select',installedOnly?{installed:id}:id),
    cancelModel:()=>ipcRenderer.invoke('yuri:model-cancel'),
    onModelProgress:callback=>{
      const fn=(_,progress)=>callback(progress)
      ipcRenderer.on('yuri:model-progress',fn)
      return ()=>ipcRenderer.removeListener('yuri:model-progress',fn)
    },
    terminal:command=>ipcRenderer.invoke('yuri:terminal',command),
    apiModels:input=>ipcRenderer.invoke('yuri:api-models',input),
    onApiDelta:fn=>{
      const listen=(_,data)=>fn(data)
      ipcRenderer.on('yuri:api-delta',listen)
      return ()=>ipcRenderer.removeListener('yuri:api-delta',listen)
    },
    apiChat:input=>ipcRenderer.invoke('yuri:api-chat',input),
    apiCancel:id=>ipcRenderer.invoke('yuri:api-cancel',id),
    connections:request=>ipcRenderer.invoke('yuri:connections',request),
    toolRequest:(text,savedChat)=>ipcRenderer.invoke('yuri:tool-request',savedChat===true?{text,source:'saved-chat'}:text),
    cancelTool:()=>ipcRenderer.invoke('yuri:tool-cancel'),
    cancelWeb:()=>ipcRenderer.invoke('yuri:web-cancel'),
    onWeb:callback=>{
      const fn=(_,value)=>callback(value)
      ipcRenderer.on('yuri:web-progress',fn)
      return ()=>ipcRenderer.removeListener('yuri:web-progress',fn)
    },
    browse:text=>ipcRenderer.invoke('yuri:browse',text),
    remove:index=>ipcRenderer.invoke('yuri:remove',index),
    task: text => ipcRenderer.invoke('yuri:task',text),
    onTask: callback => {
      const fn = (_,state) => callback(state)
      ipcRenderer.on('yuri:task-progress',fn)
      return () => ipcRenderer.removeListener('yuri:task-progress',fn)
    },
    pause: () => ipcRenderer.invoke('yuri:pause'),
    continuous: () => ipcRenderer.invoke('yuri:continuous'),
    windows: () => ipcRenderer.invoke('yuri:windows'),
    scan: token => ipcRenderer.invoke('yuri:scan', token),
    parse: (text,controls) => ipcRenderer.invoke('yuri:parse',{text,controls}),
    execute: (id,steps) => ipcRenderer.invoke('yuri:execute',{id,steps}),
    onEnd: callback => {
      const fn = () => callback()
      ipcRenderer.on('yuri:ended',fn)
      return () => ipcRenderer.removeListener('yuri:ended',fn)
    },
    onProgress: callback => {
      const fn = (_,index) => callback(index)
      ipcRenderer.on('yuri:progress',fn)
      return () => ipcRenderer.removeListener('yuri:progress',fn)
    },
    synthesize:data=>ipcRenderer.invoke('yuri:synthesize',data),
    silence:()=>ipcRenderer.invoke('yuri:silence'),
    devices:()=>ipcRenderer.invoke('yuri:devices'),
    device:name=>ipcRenderer.invoke('yuri:device',name),
    meter:()=>ipcRenderer.invoke('yuri:meter'),
    hold:()=>ipcRenderer.invoke('yuri:hold'),
    release:()=>ipcRenderer.invoke('yuri:release'),
    barge:v=>ipcRenderer.invoke('yuri:barge',v),
    performance:v=>ipcRenderer.invoke('yuri:performance',v),
    research:text=>ipcRenderer.invoke('yuri:research',text),
    cancelResearch:()=>ipcRenderer.invoke('yuri:cancel-research'),
    verify:()=>ipcRenderer.invoke('yuri:verify'),
    remaining:()=>ipcRenderer.invoke('yuri:remaining'),
    wake: phrase => ipcRenderer.invoke('yuri:wake',phrase),
    desktop: value => ipcRenderer.invoke('x1:desktop',value),
    onActivate: callback => {
      const fn=(_,mode)=>callback(mode)
      ipcRenderer.on('yuri:activate',fn)
      return ()=>ipcRenderer.removeListener('yuri:activate',fn)
    },
    onSearchProgress:callback=>{
      const receive=(_,data)=>callback(data)
      ipcRenderer.on('yuri:search-progress',receive)
      return ()=>ipcRenderer.removeListener('yuri:search-progress',receive)
    },
    globalDictation:enabled=>ipcRenderer.invoke('yuri:global-dictation',enabled),
    dictate:()=>ipcRenderer.invoke('yuri:dictate'),
    listen: () => ipcRenderer.invoke('yuri:listen'),
    run: text => ipcRenderer.invoke('yuri:run', text),
    speak: text => ipcRenderer.invoke('yuri:speak', text),
    stop: () => ipcRenderer.invoke('yuri:stop'),
    onReady: callback => {
      const notify = () => callback()
      ipcRenderer.on('yuri:ready', notify)
      return () => ipcRenderer.removeListener('yuri:ready', notify)
    },
  })
}
