// Preload bridge for the desktop shell: exposes the auto-updater to the UI.
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('x1Updater', {
  getState: () => ipcRenderer.invoke('updater:get-state'),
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
