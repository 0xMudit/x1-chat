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
