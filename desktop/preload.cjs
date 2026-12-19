// Preload bridge for the desktop shell: exposes the auto-updater to the UI.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('x1Updater', {
  getState: () => ipcRenderer.invoke('updater:get-state'),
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
  contextBridge.exposeInMainWorld('yuri', {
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
    startTasks: tokens => ipcRenderer.invoke('yuri:start-tasks',tokens),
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
    wake: () => ipcRenderer.invoke('yuri:wake'),
    desktop: value => ipcRenderer.invoke('x1:desktop',value),
    onActivate: callback => {
      const fn=(_,mode)=>callback(mode)
      ipcRenderer.on('yuri:activate',fn)
      return ()=>ipcRenderer.removeListener('yuri:activate',fn)
    },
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
